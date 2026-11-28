/** Fixed public copy supplied by the Foundation. Fees, URLs and policy text come from settings instead. */

export const SITE_NAME = "Nana Bene I Foundation";
export const TAGLINE = "Learning today. Building tomorrow.";

export const CONTACT = {
  email: "foundation@wattprostudies.com",
  phone: "024 323 9497",
  phoneHref: "tel:+233243239497",
  headerAddress: "29 Ayabeng Avenue, Adenta Housing Down, Aviation Road",
  fullAddress: "29 Ayabeng Avenue, Adenta Housing Down, Aviation Road Opposite H & M Supermarket, Ghana.",
};

/** Fixed order. The header is never built from database-managed menus. */
export const PRIMARY_NAV = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about" },
  { label: "Training Partner", href: "/training-partner" },
  { label: "Partnerships", href: "/partnership" },
  { label: "Application", href: "/application" },
  { label: "Join Membership", href: "/membership" },
  { label: "Contact Us", href: "/contact" },
] as const;

export const FIELDS = ["cybersecurity", "infrastructure and cloud", "artificial intelligence", "data analytics", "software development"];

export const VALUES = [
  { title: "Empowerment and inclusion", body: "Create pathways for underrepresented groups to participate in technology and pursue careers.", short: "Pathways for underrepresented groups to take part in technology." },
  { title: "Financial support", body: "Reduce financial barriers for motivated learners.", short: "Fewer financial barriers for motivated learners." },
  { title: "Skill development", body: "Encourage mentorship, networking, and practical learning.", short: "Mentorship, networking and practical learning." },
  { title: "Future focus", body: "Prepare future IT leaders to contribute to innovation and national development.", short: "Future IT leaders who contribute to innovation and national development." },
];

export const MISSION_POINTS = [
  "Reduce barriers to education and practical training.",
  "Promote diversity and inclusion in technology.",
  "Foster skills relevant to technology-related careers.",
  "Support mentorship and career development.",
];

export const ORG_TYPES = [
  { key: "ghanaian_ngo", label: "Ghanaian NGO", plural: "Ghanaian NGOs." },
  { key: "international_ngo", label: "International NGO registered in Ghana", plural: "International NGOs registered in Ghana." },
  { key: "cbo", label: "Community-based organisation registered with the relevant district authorities", plural: "Community-based organisations registered with the relevant district authorities." },
] as const;

export const PARTNERSHIP_ORG_TYPES = [
  "A school, college or university",
  "A government institution or agency",
  "A local NGO or foundation",
  "An international NGO",
] as const;
export const PARTNERSHIP_METHODS = [
  "Fund a program we run",
  "Advocate a program we run",
  "Refer your members to us",
  "Advertise our Membership plans",
  "Get affiliate members",
  "Get bronze members",
] as const;
export const PARTNERSHIP_START_DATES = ["Within 3 months", "3 to 6 months", "6 to 12 months"] as const;
export const PARTNERSHIP_BENEFICIARIES = [
  "Youth (especially girls)",
  "Youth (especially boys)",
  "Physically challenged individuals",
  "Basic schools",
  "Tertiary institutions",
  "Corporate institutions",
] as const;
export const PARTNERSHIP_BENEFICIARY_RANGES = ["50 – 100", "101 – 200", "201 – 300", "300 – 400", "400 – 500", "500 – 1000", "1001 – 2000", "2001 – 3000"] as const;
export const PARTNERSHIP_TRAINING = ["Artificial Intelligence", "Software Development", "Data Analytics", "Cybersecurity", "Infrastructure and Cloud", "Microsoft Office"] as const;
export const PARTNERSHIP_MEMBER_RANGES = ["50 – 100", "101 – 200", "201 – 300", "301 – 400", "401 – 500", "501 – 1,000", "1,000 – 2,000", "2,000 – 5,000", "5,000 – 10,000"] as const;
export const PARTNERSHIP_AGREEMENTS = ["A memorandum of understanding", "A contract or grant agreement", "Not applicable"] as const;

export const COURSE_CATEGORIES = [
  "Cybersecurity",
  "Artificial Intelligence",
  "Software Development",
  "Data and Data Analytics",
  "Infrastructure and Cloud",
  "Other Professional Courses (Bonjour Platform)",
] as const;

export const LANGUAGE_TOPICS = "French, English, Spanish, German, Portuguese, Italian, Chinese, Arabic, American and British Sign Language, body language, child language development, speech therapy, and child counselling.";
export const IT_TOPICS = "Artificial intelligence, cybersecurity, software development, data analytics, infrastructure and cloud, and Microsoft Office.";

export const BRONZE_BENEFITS = [
  "Secure account and payment history.",
  "Foundation messages in the member inbox.",
  "Request library or learning-platform access where eligible.",
  "Renew online when due.",
  "Receive Foundation and training-partner updates.",
];

export const NO_GUARANTEE = "Membership, scholarship applications and learning-platform access are separate processes. Paying for membership or submitting an application does not guarantee a scholarship or training place.";

export const VIDEOS = [
  { id: "A42-YzZdO6U", title: "Nana Bene I Foundation video 1" },
  { id: "z9epfy2uFzU", title: "Nana Bene I Foundation video 2" },
];

export const CATEGORY_LABEL: Record<string, string> = { bronze: "Bronze", affiliate: "Affiliate", beneficiary: "Beneficiary" };
export const FUNDING_LABEL: Record<string, string> = {
  paid: "Paid by member",
  affiliate_funded: "Paid by affiliate organisation",
  complimentary: "Complimentary (no fee charged)",
  sponsored: "Sponsored (no fee charged)",
};

/* ---------- Volunteer Recruitment and Community Development Programme ---------- */
/* Lists and wording below come from the Foundation's programme document and Volunteer Application Form. */

export const GHANA_REGIONS = ["Ahafo", "Ashanti", "Bono", "Bono East", "Central", "Eastern", "Greater Accra", "North East", "Northern", "Oti", "Savannah", "Upper East", "Upper West", "Volta", "Western", "Western North"] as const;

export const VOLUNTEER_BACKGROUNDS = ["Agriculture", "Gender and Social Development", "Health", "Education", "Water, Sanitation and Hygiene (WASH)", "Environmental Studies", "Business and Entrepreneurship", "Engineering", "Peace and Conflict Studies", "Language Studies", "Information Technology"];

export const VOLUNTEER_TRAINING = [
  "Stakeholder Engagement and Community Mobilization",
  "Proposal and Grant Writing",
  "Project Design and Development",
  "Project Planning and Management",
  "Community Needs Assessment",
  "Project Implementation and Monitoring",
  "Digital Learning Platform Promotion and Membership Recruitment",
];

export const VOLUNTEER_GENDERS = ["Female", "Male", "Prefer not to say"] as const;
export const EQUIVALENT_EXPERIENCE = "Equivalent Professional Experience";
export const VOLUNTEER_QUALIFICATIONS = ["Certificate", "Diploma", "Bachelor's Degree", "Master's Degree", "Doctorate", EQUIVALENT_EXPERIENCE] as const;
export const VOLUNTEER_EXPERTISE = ["Agriculture", "Gender and Social Development", "Health", "Education", "Water and Sanitation", "Environmental Studies", "Business and Entrepreneurship", "Engineering", "Peace and Conflict Studies", "Language Studies", "Information Technology"] as const;
export const VOLUNTEER_SERVICE_AREAS = ["Rural Communities", "Urban Communities", "Underserved Communities", "Any Assigned Location"] as const;
export const VOLUNTEER_AVAILABILITY = ["Full-time", "Part-time", "Weekends", "Flexible Schedule"] as const;
export const VOLUNTEER_DIGITAL_SKILLS = ["Computer Literacy", "Microsoft Office", "Internet and Digital Platforms", "Social Media", "Data Management", "IT Support"] as const;
/** The form's three levels, plus "None" so that nobody has to overstate a skill they do not have. */
export const VOLUNTEER_SKILL_LEVELS = ["None", "Basic", "Intermediate", "Advanced"] as const;

/** Section G of the Volunteer Application Form, word for word. */
export const VOLUNTEER_DECLARATION = [
  "I declare that the information provided in this application is accurate and complete to the best of my knowledge.",
  "I understand that submission of this application does not automatically guarantee appointment. Successful applicants will be required to comply with the Foundation's Volunteer Recruitment Policy, Code of Conduct, safeguarding requirements, and other applicable organizational policies.",
  "I consent to the Foundation processing my application information for recruitment, volunteer administration, and programme management purposes in accordance with applicable data protection requirements.",
];

export const VOLUNTEER_NOTE = "Submitting an application does not automatically guarantee appointment. Applying is free. Volunteering is separate from membership and from scholarship applications, and does not give membership, a scholarship or a training place.";
