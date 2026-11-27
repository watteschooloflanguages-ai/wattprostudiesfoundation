import { PageHeaderBanner } from "@/components/PageHeaderBanner";

export const metadata = {
  title: "Gallery",
  description:
    "Photos from Nana Bene I Foundation classrooms, learning sessions, and community outreach in Ghana.",
};

const GALLERY_ITEMS = [
  {
    src: "/assets/images/learners.jpeg",
    alt: "A young learner wearing a Nana Bene I IT Foundation shirt working at a laptop in a classroom",
    caption: "Hands-on computer learning in a Foundation-branded classroom session",
  },
  {
    src: "/assets/images/gallery/classroom-dual.jpg",
    alt: "Two learners smiling while practicing on laptops in Foundation polo shirts",
    caption: "Building practical digital confidence together",
  },
  {
    src: "/assets/images/watt-partner.png",
    alt: "Learners gathered around a laptop collaborating on an exercise",
    caption: "Collaborative learning with our official training partner WATT Professional Studies",
  },
  {
    src: "/assets/images/gallery/classroom-1.jpg",
    alt: "Classroom IT learning session supported by Nana Bene I Foundation",
    caption: "Focused computer training environment",
  },
  {
    src: "/assets/images/gallery/classroom-2.jpg",
    alt: "Learners engaged with laptops during a practical IT session",
    caption: "Practical technology skills development",
  },
  {
    src: "/assets/images/gallery/classroom-3.jpg",
    alt: "Students building technology skills during a training cohort",
    caption: "Learning today. Building tomorrow.",
  },
];

export default function GalleryPage() {
  return (
    <div className="bg-white">
      <PageHeaderBanner
        eyebrow="Learning in Action"
        title="Gallery"
        subtitle="Moments of inclusive digital learning, collaboration, and classroom practice across our community."
        breadcrumbLabel="Gallery"
      />

      <section className="py-14 sm:py-16 bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {GALLERY_ITEMS.map((item) => (
              <figure
                key={item.src}
                className="rounded-2xl overflow-hidden bg-white border border-neutral-200 shadow-xs flex flex-col"
              >
                <div className="aspect-[4/3] bg-neutral-100 overflow-hidden">
                  <img
                    src={item.src}
                    alt={item.alt}
                    loading="lazy"
                    className="w-full h-full object-cover object-top hover:scale-103 transition-transform duration-300"
                  />
                </div>
                <figcaption className="p-4 text-sm text-neutral-700 font-medium">
                  {item.caption}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
