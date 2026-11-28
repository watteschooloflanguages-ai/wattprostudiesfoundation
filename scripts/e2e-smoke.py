#!/usr/bin/env python3
"""
End-to-end smoke test against a RUNNING demo-mode build (SEED_DEMO=true, no Paystack key).

    npm run build && npx next start &      # or the platform preview
    python3 scripts/e2e-smoke.py [http://localhost:3000]

It signs in as the demo accounts and calls the real server actions over HTTP, so it checks
what unit tests cannot: cookies, CSRF origin checks, redirects and server-side role checks.
Rows it creates use @e2e.test.invalid addresses and are deleted at the end.
Use it on a development database only.
"""
import json, os, re, subprocess, sys, tempfile, html, time

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ACTIONS = {v["exportedName"]: k for k, v in json.load(open(os.path.join(ROOT, ".next/server/server-reference-manifest.json")))["node"].items()}
ENV = {}
for name in (".env", ".env.local"):
    path = os.path.join(ROOT, name)
    if os.path.exists(path):
        ENV.update(line.strip().split("=", 1) for line in open(path) if "=" in line and not line.lstrip().startswith("#"))
DEMO_FILE = os.path.join(ROOT, "demo.config.json")
DEMO = json.load(open(DEMO_FILE)) if os.path.exists(DEMO_FILE) else {}
# Settings given in the environment win over the files (scripts/with-demo-copy.sh relies on this).
ENV.update({k: os.environ[k] for k in ("DATABASE_URL", "DEMO_PASSWORD") if k in os.environ})
PW = ENV.get("DEMO_PASSWORD") or DEMO.get("password")
NEEDS_DEMO = "This check signs in as the sample accounts, so it needs a copy of the site running in demo mode.\nDemo mode is off in this project. Run:  bash scripts/with-demo-copy.sh   (see Tests in the README)."
if not PW or "Demo accounts" not in subprocess.run(["curl", "-s", "-m", "20", BASE + "/login"], capture_output=True, text=True).stdout:
    sys.exit(NEEDS_DEMO)
DB = ENV["DATABASE_URL"]
TAG = str(int(time.time()))
STARTED = None  # set once sql() is defined
results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS  " if ok else "FAIL  ") + name + (f"   [{detail}]" if detail and not ok else ""))


def sql(q):
    return subprocess.run(["psql", DB, "-At", "-c", q], capture_output=True, text=True).stdout.strip()


STARTED = sql("select now()")


class Client:
    def __init__(self):
        self.jar = tempfile.NamedTemporaryFile(delete=False).name

    def get(self, path):
        out = subprocess.run(["curl", "-s", "-b", self.jar, "-c", self.jar, "-D", "-", BASE + path], capture_output=True, text=True).stdout.replace("\r\n", "\n")
        head, _, body = out.partition("\n\n")
        status = int(head.split()[1])
        loc = re.search(r"(?im)^location: (.*)$", head)
        # React separates adjacent text nodes with <!-- --> markers; remove them so text can be matched.
        return status, (loc.group(1).strip() if loc else ""), html.unescape(body.replace("<!-- -->", ""))

    def act(self, name, page, fields, origin=BASE, files=None):
        args = ["curl", "-s", "-b", self.jar, "-c", self.jar, "-D", "-", "-H", f"Next-Action: {ACTIONS[name]}", "-H", "Accept: text/x-component", "-H", f"Origin: {origin}"]
        for k, v in fields:
            args += ["--form-string", f"_1_{k}={v}"]
        # The argument list must come last, exactly as a browser sends it.
        args += ["--form-string", '0=[{"ok":false},"$K1"]']
        out = subprocess.run(args + [BASE + page], capture_output=True, text=True).stdout.replace("\r\n", "\n")
        head, _, body = out.partition("\n\n")
        redirect = re.search(r"(?im)^x-action-redirect: (.*)$", head)
        return {"status": int(head.split()[1]), "redirect": redirect.group(1).strip().split(";")[0] if redirect else "", "body": body, "head": head}

    def login(self, email, password=None, nxt=""):
        return self.act("loginAction", "/login", [("identifier", email), ("password", password or PW), ("next", nxt)])


def text(body):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", re.sub(r"<script.*?</script>", "", body, flags=re.S)))


# ---------- signed-out visitor ----------
anon = Client()
s, _, home = anon.get("/")
header = re.search(r"<header.*?</header>", home, flags=re.S).group(0)
check("homepage: exactly one Donate button in the header, none in the primary menu", header.count('href="/donate"') == 1)
check("homepage: Member Login is visible when signed out", "Member Login" in text(header) and 'href="/login"' in home)
check("homepage: the unrelated footer-logo.png is never referenced", "footer-logo" not in home)

r = anon.act("loginAction", "/login", [("identifier", "member@demo.test"), ("password", PW), ("next", "")], origin="https://evil.example")
check("CSRF: a server action posted from another origin is rejected", r["status"] >= 400 and not r["redirect"], f"status {r['status']}")
r = anon.login("member@demo.test", "wrong-password-1")
check("login: wrong password is refused with a helpful message", not r["redirect"] and "incorrect" in r["body"])
check("login: no session cookie is issued on failure", "nbf_session" not in open(anon.jar).read())

r = anon.act("donateAction", "/donate", [("donorName", ""), ("email", f"donor{TAG}@e2e.test.invalid"), ("amount", "0.50")])
check("donation: below-minimum amount is refused", not r["redirect"] and "minimum donation" in r["body"])
r = anon.act("donateAction", "/donate", [("donorName", ""), ("email", f"donor{TAG}@e2e.test.invalid"), ("amount", "25")])
don = r["redirect"]
check("donation: valid amount goes to a payment status page", don.startswith("/payment/DON-"), don)
s, _, page = anon.get(don)
check("donation: shows a clear PENDING state and says no money was taken", s == 200 and "Payment pending" in page and "no money has been taken" in page)
anon.act("simulatePaymentAction", don, [("reference", don.split("/")[-1]), ("outcome", "failed")])
s, _, page = anon.get(don)
check("donation: shows a clear FAILED state", "did not go through" in page)
check("donation: recorded in donations, never in membership payments", sql(f"select count(*) from donations where reference='{don.split('/')[-1]}'") == "1" and sql(f"select count(*) from payments where reference='{don.split('/')[-1]}'") == "0")

r = anon.act("submitApplicationAction", "/application", [("fullName", "E2E Applicant"), ("phone", "0240000000"), ("email", f"apply{TAG}@e2e.test.invalid"), ("categories", "Cybersecurity"), ("categories", "Software Development"), ("courseNames", "Intro course"), ("institution", "None"), ("applicantStatus", "staff"), ("optionId", sql("select id from application_options order by sort_order limit 1")), ("consent", "on")])
check("application: staff applicant without a staff title is refused", "staffTitle" in r["body"] and "recorded for Foundation review" not in r["body"])
r = anon.act("submitApplicationAction", "/application", [("fullName", "E2E Applicant"), ("phone", "0240000000"), ("email", f"apply{TAG}@e2e.test.invalid"), ("categories", "Cybersecurity"), ("categories", "Software Development"), ("courseNames", "Intro course"), ("institution", "None"), ("applicantStatus", "student"), ("optionId", sql("select id from application_options order by sort_order limit 1")), ("consent", "on")])
check("application: valid submission is recorded, with no payment and no guarantee", "recorded for Foundation review" in r["body"] and "No payment has been taken" in r["body"] and sql(f"select categories from applications where email='apply{TAG}@e2e.test.invalid'") == "Cybersecurity; Software Development")

r = anon.act("registerBronzeAction", "/membership/bronze", [("name", "Dup"), ("email", "member@demo.test"), ("phone", "0240000000"), ("username", ""), ("password", "Learning2026"), ("confirmPassword", "Learning2026"), ("acknowledge", "on")])
check("registration: an existing email is sent to sign in / reset, not duplicated", not r["redirect"] and "already uses this email" in r["body"] and sql("select count(*) from users where email='member@demo.test'") == "1")

new = Client()
r = new.act("registerBronzeAction", "/membership/bronze", [("name", "E2E Member"), ("email", f"new{TAG}@e2e.test.invalid"), ("phone", "0240000000"), ("username", f"e2e{TAG}"), ("password", "Learning2026"), ("confirmPassword", "Learning2026"), ("acknowledge", "on")])
mem_pay = r["redirect"]
check("registration: new member is signed in and taken straight to payment", mem_pay.startswith("/payment/MEM-") and "nbf_session" in open(new.jar).read(), mem_pay)
check("registration: password is stored as a salted scrypt hash, never in plain text", sql(f"select password_hash like 'scrypt$%' and password_hash not like '%Learning2026%' from users where email='new{TAG}@e2e.test.invalid'") == "t")
s, _, dash = new.get("/dashboard")
check("member dashboard: unpaid membership shows as pending with a Pay action", "pending" in text(dash).lower() and "Awaiting payment" in dash)
new.act("simulatePaymentAction", mem_pay, [("reference", mem_pay.split("/")[-1]), ("outcome", "success")])
s, _, page = new.get(mem_pay)
check("payment: shows a clear SUCCESS state after verification", "Payment verified" in page)
s, _, dash = new.get("/dashboard")
check("member dashboard: membership is active, payment is in history, confirmation is in the inbox", "Paid by member" in dash and mem_pay.split("/")[-1] in dash and "Payment received: Bronze membership" in dash)
r = anon.act("simulatePaymentAction", mem_pay, [("reference", mem_pay.split("/")[-1]), ("outcome", "failed")])
check("payment: a verified payment cannot be flipped afterwards", sql(f"select status from payments where reference='{mem_pay.split('/')[-1]}'") == "success")
u = Client()
r = u.login(f"e2e{TAG}", "Learning2026")
check("login: works with a username as well as an email", r["redirect"] == "/dashboard", r["redirect"])

# ---------- forms without JavaScript (slow connection, script blocked, or submitted before the page finished loading) ----------
raw = subprocess.run(["curl", "-s", BASE + "/login"], capture_output=True, text=True).stdout
form = re.search(r"<form[^>]*>.*?</form>", raw[raw.index('id="main"'):], flags=re.S).group(0)
form_tag = re.match(r"<form[^>]*>", form).group(0)
check("forms: served as POST forms, so fields can never end up in the address bar", 'method="post"' in form_tag.lower(), form_tag)
nojs_jar = tempfile.NamedTemporaryFile(delete=False).name
nojs = ["curl", "-s", "-o", "/dev/null", "-D", "-", "-c", nojs_jar, "-H", f"Origin: {BASE}"]
for n, v in re.findall(r'<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?', form):
    nojs += ["--form-string", f"{html.unescape(n)}={html.unescape(v)}"]
nojs += ["--form-string", "identifier=member@demo.test", "--form-string", f"password={PW}", BASE + "/login"]
head = subprocess.run(nojs, capture_output=True, text=True).stdout.replace("\r\n", "\n")
loc = re.search(r"(?im)^location: (.*)$", head)
check("forms: sign-in works with JavaScript switched off (plain POST, then redirect)", head.split()[1] == "303" and bool(loc) and loc.group(1).strip().endswith("/dashboard") and "nbf_session" in open(nojs_jar).read(), head[:200])

# ---------- demo member ----------
member = Client()
r = member.login("member@demo.test", nxt="/dashboard/affiliate")
check("login: returns to the originally requested dashboard", r["redirect"] == "/dashboard/affiliate", r["redirect"])
cookie_line = re.search(r"(?im)^set-cookie: nbf_session=.*$", r["head"])
check("session cookie is HttpOnly with SameSite set", bool(cookie_line) and "httponly" in cookie_line.group(0).lower() and "samesite" in cookie_line.group(0).lower())
s, _, dash = member.get("/dashboard")
hdr = text(re.search(r"<header.*?</header>", dash, flags=re.S).group(0))
check("header: a member sees Member-Dashboard only (no Affiliate or Admin links)", "Member-Dashboard" in hdr and "Affiliate-Dashboard" not in hdr and "Admin-Dashboard" not in hdr and "Member Login" not in hdr)
bonjour_url = sql("select value from settings where key='bonjour_url'")
watt_url = sql("select value from settings where key='watt_eschool_url'")
opens = re.findall(r'<a href="([^"]+)"[^>]*>Open ([^<]+)<', dash)
check("learning access: the Open button goes to the confirmed provider's own URL", opens == [(bonjour_url, "Bonjour e-learning")], str(opens))
check("learning access: Bonjour confirmation does NOT open WATT E-School", not any(watt_url == o[0] for o in opens) and "WATT E-School" in dash)
s, loc, _ = member.get("/admin")
check("permissions: a member cannot open the Admin-Dashboard", s == 307 and loc.endswith("/dashboard?notice=forbidden"), f"{s} {loc}")
s, _, _ = member.get("/api/admin/export?platform=bonjour")
check("permissions: a member cannot download the admin export", s == 403, str(s))
before = sql("select count(*) from memberships where funding_type='complimentary'")
r = member.act("adminGrantComplimentary", "/admin", [("email", "member@demo.test"), ("category", "bronze"), ("fundingType", "complimentary"), ("reason", "self-grant attempt")])
check("permissions: a member calling an admin action directly changes nothing", before == sql("select count(*) from memberships where funding_type='complimentary'") and sql("select count(*) from audit_log where detail like '%self-grant attempt%'") == "0")
r = member.act("adminSaveSettings", "/admin", [("bronze_fee", "1")])
check("permissions: a member cannot change settings", sql("select value from settings where key='bronze_fee'") != "1.00")
r = member.act("enrolBeneficiaryAction", "/dashboard/affiliate", [("name", "X Y"), ("email", f"x{TAG}@e2e.test.invalid"), ("phone", "0240000000"), ("eligible", "on")])
check("permissions: a member without an affiliate cannot enrol beneficiaries", sql(f"select count(*) from users where email='x{TAG}@e2e.test.invalid'") == "0")
r = member.act("messageAdminAction", "/dashboard", [("subject", f"E2E question {TAG}"), ("body", "Hello from the smoke test.")])
check("messaging: a member can message the Foundation", sql(f"select direction from messages where subject='E2E question {TAG}'") == "to_admin")

# ---------- affiliate awaiting review ----------
pend = Client()
pend.login("pending-org@demo.test")
s, _, page = pend.get("/dashboard/affiliate")
check("affiliate (pending): dashboard explains enrolment is blocked and hides the form", "Beneficiary enrolment is not available yet" in page and "still being reviewed" in page and "Register a beneficiary" not in page)
r = pend.act("enrolBeneficiaryAction", "/dashboard/affiliate", [("name", "Blocked Learner"), ("email", f"blocked{TAG}@e2e.test.invalid"), ("phone", "0240000000"), ("eligible", "on")])
check("affiliate (pending): enrolment is refused on the server even if the form is bypassed", "still being reviewed" in r["body"] and sql(f"select count(*) from users where email='blocked{TAG}@e2e.test.invalid'") == "0")
r = pend.act("payMembershipAction", "/dashboard/affiliate", [("category", "affiliate")])
check("affiliate (pending): cannot pay the affiliate fee before approval", not r["redirect"] and "approved" in r["body"])
s, _, directory = anon.get("/affiliates")
check("directory: lists the approved, active, consenting organisation only", "Demo Community Learning Organisation" in directory and "Demo Youth Skills Network" not in directory)

# ---------- approved affiliate ----------
org = Client()
org.login("affiliate@demo.test")
s, _, page = org.get("/dashboard/affiliate")
hdr = text(re.search(r"<header.*?</header>", page, flags=re.S).group(0))
check("header: an affiliate sees Member- and Affiliate-Dashboard, not Admin", "Member-Dashboard" in hdr and "Affiliate-Dashboard" in hdr and "Admin-Dashboard" not in hdr)
check("affiliate (approved + active): enrolment form and beneficiary list are shown", "Register a beneficiary" in page and "Esi Demo" in page)
learner_email = f"learner{TAG}@e2e.test.invalid"
r = org.act("enrolBeneficiaryAction", "/dashboard/affiliate", [("name", "E2E Learner"), ("email", learner_email), ("phone", "0240000000"), ("eligible", "on")])
invite = re.search(r"/reset-password/([A-Za-z0-9_\-]+)", r["body"])
check("beneficiary: enrolled with NO password; honest note that the invite email was not sent", bool(invite) and "could not be sent" in r["body"] and sql(f"select password_hash is null from users where email='{learner_email}'") == "t")
s, _, page = anon.get("/reset-password/" + invite.group(1))
check("beneficiary: one-time link opens the set-up page", "Set up your account" in page and learner_email in page)
r = anon.act("resetPasswordAction", "/reset-password/" + invite.group(1), [("token", invite.group(1)), ("password", "Learning2026"), ("confirmPassword", "Learning2026")])
check("beneficiary: chooses their own password", r["redirect"].startswith("/login"), r["redirect"])
s, _, page = anon.get("/reset-password/" + invite.group(1))
check("beneficiary: the link cannot be used twice", "no longer valid" in page)
learner = Client()
r = learner.login(learner_email, "Learning2026")
s, _, page = learner.get("/dashboard")
check("beneficiary: can sign in to their own account; fee not yet paid", r["redirect"] == "/dashboard" and "Beneficiary membership" in page and "has not yet paid" in page)
mid = sql(f"select m.id from memberships m join users u on u.id=m.user_id where u.email='{learner_email}'")
r = learner.act("payBeneficiaryAction", "/dashboard/affiliate", [("membershipId", mid)])
check("beneficiary: cannot start the affiliate's payment themselves", not r["redirect"])
other = sql("select m.id from memberships m join users u on u.id=m.user_id where u.email='member@demo.test'")
r = org.act("payBeneficiaryAction", "/dashboard/affiliate", [("membershipId", other)])
check("affiliate: cannot pay for (or touch) someone who is not their beneficiary", not r["redirect"] and "not enrolled through your organisation" in r["body"])
r = org.act("payBeneficiaryAction", "/dashboard/affiliate", [("membershipId", mid)])
ben_pay = r["redirect"]
org.act("simulatePaymentAction", ben_pay, [("reference", ben_pay.split("/")[-1]), ("outcome", "success")])
check("beneficiary: affiliate's verified payment activates the learner's membership", sql(f"select status||'/'||funding_type from memberships where id={mid}") == "active/affiliate_funded")

# ---------- volunteers ----------
s, _, vpage = anon.get("/volunteer")
assignments = ["Community Mobilization", "Membership Recruitment", "Beneficiary Recruitment", "Digital Education Promotion", "School and Institutional Engagement", "Corporate Partnership Development", "Project Management", "Monitoring and Evaluation"]
check("volunteer page: the Foundation's programme text, eligibility, training and all eight assignments are shown", s == 200 and 'href="/volunteer"' in home and "Who can become a Volunteer?" in vpage and "college degree or demonstrate equivalent professional experience" in vpage and "Proposal and Grant Writing" in vpage and all(a in vpage for a in assignments))
check("volunteer page: form has sections A to G; nothing the Foundation did not say (no 'unpaid', no placeholder roles)", all(f"Section {x}:" in vpage for x in "ABCDEFG") and "does not automatically guarantee appointment" in vpage and "unpaid" not in vpage.lower() and "Mentoring and career guidance" not in vpage)
role_ids = sql("select string_agg(id::text, ',') from (select id from volunteer_roles where active and label in ('Community Mobilization','Beneficiary Recruitment') order by sort_order) r").split(",")
vol_email = f"vol{TAG}@e2e.test.invalid"
def vol_fields(extra, **changes):
    fields = {"dateOfBirth": "1996-04-12", "gender": "Female", "nationality": "Ghanaian", "address": "12 Test Street, Adenta", "region": "Greater Accra", "district": "Adentan Municipal", "community": "Adenta", "whatsapp": "",
              "qualification": "Bachelor's Degree", "institution": "University of Ghana", "course": "Information Technology", "completionYear": "2019", "professionalQualification": "",
              "occupation": "Teacher", "employer": "", "yearsExperience": "4", "previousExperience": "", "expertiseOther": "", "motivation": "I want to help my community access digital learning.", "assignmentOther": "", "preferredRegion": "Any region",
              "ref1Name": "E2E Referee One", "ref1Org": "Test School", "ref1Phone": "0240000001", "ref1Email": "", "ref2Name": "E2E Referee Two", "ref2Org": "Test NGO", "ref2Phone": "0240000002", "ref2Email": "two@e2e.test.invalid",
              "signature": "E2E Volunteer", "name": "E2E Volunteer", "email": vol_email, "phone": "0240000000", "password": "Learning2026", "confirmPassword": "Learning2026"}
    fields.update(changes)
    multi = [("roleIds", role_ids[0]), ("roleIds", role_ids[1]), ("expertise", "Education"), ("expertise", "Information Technology"), ("serviceAreas", "Rural Communities"), ("availability", "Part-time"), ("availability", "Weekends")]
    return list(fields.items()) + multi + [(f"skill_{i}", "Intermediate") for i in range(6)] + extra
vol = Client()
r = vol.act("applyVolunteerAction", "/volunteer", vol_fields([]))
check("volunteer: an application without the declaration is refused and no account is created", not r["redirect"] and "Declaration" in r["body"] and sql(f"select count(*) from users where email='{vol_email}'") == "0")
r = vol.act("applyVolunteerAction", "/volunteer", vol_fields([("declaration", "on")], dateOfBirth=f"{time.gmtime().tm_year - 16}-01-01"))
check("volunteer: an applicant under the minimum age is refused", not r["redirect"] and "or older" in r["body"] and sql(f"select count(*) from users where email='{vol_email}'") == "0")
r = vol.act("applyVolunteerAction", "/volunteer", vol_fields([("declaration", "on")], institution="", ref2Phone="0240000001"))
check("volunteer: a degree without an institution, or the same referee twice, is refused with the fields named", not r["redirect"] and "Name of institution" in r["body"] and "Reference 2 name" in r["body"])
r = vol.act("applyVolunteerAction", "/volunteer", vol_fields([("declaration", "on")]))
vid = sql(f"select v.id from volunteers v join users u on u.id=v.user_id where u.email='{vol_email}'")
check("volunteer: a complete application is recorded for review and the applicant is signed in", r["redirect"] == "/dashboard?notice=volunteer-submitted" and sql(f"select status from volunteers where id={vid or 0}") == "pending", r["redirect"])
stored = sql(f"select region||'|'||qualification||'|'||completion_year||'|'||areas||'|'||availability||'|'||ref1_name||'|'||ref2_org||'|'||signature_name||'|'||(digital_skills like 'Computer Literacy: Intermediate;%') from volunteers where id={vid or 0}")
check("volunteer: every section is stored (personal, education, assignments, availability, both references, signature, digital skills)", stored == "Greater Accra|Bachelor's Degree|2019|Community Mobilization; Beneficiary Recruitment|Part-time; Weekends|E2E Referee One|Test NGO|E2E Volunteer|true", stored)
check("volunteer: applying creates no membership and no payment", sql(f"select (select count(*) from memberships m join users u on u.id=m.user_id where u.email='{vol_email}') + (select count(*) from payments p join users u on u.id=p.payer_user_id where u.email='{vol_email}')") == "0")
s, _, vdash = vol.get("/dashboard?notice=volunteer-submitted")
check("volunteer: dashboard shows the application, and membership as optional", "Volunteering" in vdash and "waiting for the Foundation to review" in vdash and "Community Mobilization" in vdash and "Membership (optional)" in vdash)
r = vol.act("applyVolunteerAction", "/volunteer", [f for f in vol_fields([("declaration", "on")]) if f[0] not in ("name", "email", "password", "confirmPassword")])
check("volunteer: a second application from the same account is refused", not r["redirect"] and "already applied" in r["body"] and sql(f"select count(*) from volunteers where id={vid}") == "1")
r = vol.act("adminReviewVolunteer", "/admin", [("volunteerId", vid), ("status", "approved"), ("referencesChecked", "on"), ("safeguardingBriefed", "on"), ("adminNotes", "")])
check("permissions: a volunteer cannot approve their own application", sql(f"select status from volunteers where id={vid}") == "pending")

# ---------- administrator ----------
admin = Client()
r = admin.login("admin@demo.test", nxt="/admin?tab=settings")
check("login: an administrator lands on the Admin-Dashboard", r["redirect"] == "/admin?tab=settings", r["redirect"])
tabs = ["overview", "members", "messages", "affiliates", "applications", "volunteers", "access", "payments", "complimentary", "content", "settings", "audit"]
bad = [t for t in tabs if admin.get(f"/admin?tab={t}")[0] != 200]
check("admin: all twelve tabs render", not bad, str(bad))
s, _, page = admin.get("/admin?tab=overview")
hdr = text(re.search(r"<header.*?</header>", page, flags=re.S).group(0))
check("header: an administrator sees Admin-Dashboard only", "Admin-Dashboard" in hdr and "Member-Dashboard" not in hdr)
s, _, page = admin.get("/admin?tab=messages")
check("admin: sees the member's message", f"E2E question {TAG}" in page)
r = admin.act("adminSendMessage", "/admin", [("audience", "one"), ("email", "member@demo.test"), ("subject", f"E2E reply {TAG}"), ("body", "Thanks for your message."), ("alsoSms", "on")])
check("admin: reply reaches the inbox; SMS outcome is reported honestly", "delivered to 1 member inbox" in r["body"] and "skipped (no consent)" in r["body"])
s, _, dash = member.get("/dashboard")
unread = re.search(r"(\d+) unread", dash)
check("messaging: the member sees the reply as unread", f"E2E reply {TAG}" in dash and bool(unread) and int(unread.group(1)) >= 1)
s, _, csv = admin.get("/api/admin/export?platform=watt_eschool")
check("admin: export is per platform and CSV", s == 200 and "Full name" in csv and "Bonjour" not in csv)

r = admin.act("adminReviewVolunteer", "/admin", [("volunteerId", vid), ("status", "approved"), ("adminNotes", "e2e")])
check("volunteer: approval is refused until both references are checked", "references have been checked" in r["body"] and sql(f"select status from volunteers where id={vid}") == "pending")
r = admin.act("adminReviewVolunteer", "/admin", [("volunteerId", vid), ("status", "approved"), ("referencesChecked", "on"), ("adminNotes", "e2e")])
check("volunteer: approval also needs the safeguarding requirements to be met", "safeguarding requirements" in r["body"] and sql(f"select status from volunteers where id={vid}") == "pending")
r = admin.act("adminReviewVolunteer", "/admin", [("volunteerId", vid), ("status", "approved"), ("referencesChecked", "on"), ("safeguardingBriefed", "on"), ("adminNotes", "Private e2e note")])
s, _, vdash = vol.get("/dashboard")
check("volunteer: once both are recorded the applicant is approved and told so; private notes stay private", sql(f"select status from volunteers where id={vid}") == "approved" and "Your volunteer application: approved" in vdash and "Private e2e note" not in vdash)
s, _, vadmin = admin.get("/admin?tab=volunteers&q=Adenta")
check("volunteer: the administrator sees the full application and can search by community", "E2E Volunteer" in vadmin and "University of Ghana" in vadmin and "E2E Referee Two" in vadmin and "Section F:" in vadmin)
r = admin.act("adminSendMessage", "/admin", [("audience", "volunteers"), ("email", ""), ("subject", f"E2E volunteers {TAG}"), ("body", "A note for approved volunteers.")])
check("volunteer: administrators can message all approved volunteers", "delivered to 1 member inbox" in r["body"], r["body"][-200:])

revenue_before = sql("select coalesce(sum(amount_pesewas),0) from payments where status='success'")
r = admin.act("adminGrantComplimentary", "/admin", [("email", "pending-org@demo.test"), ("category", "bronze"), ("fundingType", "complimentary"), ("reason", f"E2E grant {TAG}")])
check("complimentary: grant activates membership, is audited and adds no revenue", "not counted as revenue" in r["body"] and sql("select m.status||'/'||m.funding_type from memberships m join users u on u.id=m.user_id where u.email='pending-org@demo.test' and m.category='bronze'") == "active/complimentary" and revenue_before == sql("select coalesce(sum(amount_pesewas),0) from payments where status='success'") and sql(f"select count(*) from audit_log where detail like '%E2E grant {TAG}%'") == "1")

wid = sql("select a.id from platform_access a join users u on u.id=a.user_id where u.email='member@demo.test' and a.platform='watt_eschool'")
r = admin.act("adminDecideAccess", "/admin", [("accessId", wid), ("status", "confirmed"), ("adminNotes", ""), ("providerAccountRef", "")])
check("learning access: 'confirmed' is refused without provider confirmation", "provider has confirmed" in r["body"] and sql(f"select status from platform_access where id={wid}") == "pending")
r = admin.act("adminDecideAccess", "/admin", [("accessId", wid), ("status", "approved"), ("adminNotes", "e2e"), ("providerAccountRef", "")])
s, _, dash = member.get("/dashboard")
opens = re.findall(r'<a href="([^"]+)"[^>]*>Open ([^<]+)<', dash)
check("learning access: approving WATT E-School still shows no Open button for it", sql(f"select status from platform_access where id={wid}") == "approved" and opens == [(bonjour_url, "Bonjour e-learning")], str(opens))
r = admin.act("adminDecideAccess", "/admin", [("accessId", wid), ("status", "confirmed"), ("adminNotes", "e2e"), ("providerAccountRef", "member@demo.test"), ("providerConfirmed", "on")])
s, _, dash = member.get("/dashboard")
opens = re.findall(r'<a href="([^"]+)"[^>]*>Open ([^<]+)<', dash)
check("learning access: once confirmed, each Open button points at its own provider", sorted(opens) == sorted([(bonjour_url, "Bonjour e-learning"), (watt_url, "WATT E-School")]), str(opens))

current = {k: sql(f"select value from settings where key='{k}'") for k in sql("select string_agg(key, ',') from settings").split(",")}
def save(overrides):
    booleans = {"sms_enabled", "volunteer_open", "volunteer_require_checks"}
    merged = {k: v for k, v in {**current, **overrides}.items() if ":" not in k}
    fields = [(k, v) for k, v in merged.items() if k not in booleans] + [(k, "on") for k in booleans if merged.get(k) == "true"]
    return admin.act("adminSaveSettings", "/admin", fields)
r = save({"bronze_fee": "75", "donate_button_text": "Give Now", "renewal_policy": "anniversary"})
pages = {p: anon.get(p)[2] for p in ["/", "/membership", "/membership/bronze", "/training-partner", "/faqs", "/terms"]}
check("settings: a fee change appears on every page that shows the fee", all("GHS 75.00" in pages[p] for p in ["/membership", "/membership/bronze", "/training-partner", "/faqs"]))
check("settings: Donate button text and renewal policy come from settings", "Give Now" in pages["/"] and "one year from that date" in pages["/terms"] and "one year from that date" in pages["/faqs"])
r2 = save({"bronze_fee": "-5", "bonjour_url": "javascript:alert(1)"})
check("settings: invalid values are refused", "correct the highlighted" in r2["body"] and sql("select value from settings where key='bonjour_url'") == current["bonjour_url"])
save({})
check("settings: restored to their previous values", sql("select value from settings where key='bronze_fee'") == current["bronze_fee"] and "Donate Now" in anon.get("/")[2])

r = anon.act("forgotPasswordAction", "/forgot-password", [("identifier", "nobody-here@e2e.test.invalid")])
r2 = anon.act("forgotPasswordAction", "/forgot-password", [("identifier", learner_email)])
check("password reset: same public message whether or not the account exists", "If an account matches" in r["body"] and "If an account matches" in r2["body"] and "/reset-password/" not in r["body"])

r = member.act("logoutAction", "/", [])
s, loc, _ = member.get("/dashboard")
check("logout: the session is ended on the server", s == 307 and "/login" in loc)

# ---------- clean up everything this run created ----------
sql(f"""
do $$ declare ids int[]; begin
  select array_agg(id) into ids from users where email like '%{TAG}@e2e.test.invalid';
  delete from messages where user_id = any(ids) or subject like '%{TAG}';
  delete from platform_access where user_id = any(ids);
  delete from volunteers where user_id = any(ids);
  delete from payments where payer_user_id = any(ids) or membership_id in (select id from memberships where user_id = any(ids));
  delete from memberships where user_id = any(ids);
  delete from user_tokens where user_id = any(ids);
  delete from sessions where user_id = any(ids);
  delete from audit_log where actor_user_id = any(ids);
  delete from users where id = any(ids);
  delete from donations where email like '%{TAG}@e2e.test.invalid';
  delete from applications where email like '%{TAG}@e2e.test.invalid';
  delete from outbox where recipient like '%{TAG}@e2e.test.invalid';
  delete from memberships where grant_reason = 'E2E grant {TAG}';
  delete from audit_log where created_at >= '{STARTED}';
  delete from messages where created_at >= '{STARTED}';
  delete from outbox where created_at >= '{STARTED}';
  update platform_access set status='pending', provider_account_ref=null, provider_confirmed_at=null, decided_at=null, decided_by=null, admin_notes=null where id={wid};
  delete from rate_limits;
end $$;""")

print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)
