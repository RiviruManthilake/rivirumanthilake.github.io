// Edit your details here. Every page, the footer, the form and the SEO tags read from this file.
export const SITE = {
  name: "Riviru Manthilake",
  url: "https://rivirumanthilake.github.io",
  description:
    "Full-stack developer and designer from Sri Lanka: web apps, APIs, security, neural networks, graphic design and video.",
  ogImage: "/og.png",
  email: "your-email@example.com", // TODO
  formEndpoint: "https://formspree.io/f/xaejwrzd", // TODO: your Formspree form (see notes)
  socials: [
    // TODO: real links. Delete the ones you don't use
    // {
    //   label: "Email",
    //   value: "your-email@example.com",
    //   href: "mailto:your-email@example.com",
    //   icon: "mail",
    // },
    // {
    //   label: "WhatsApp",
    //   value: "+94 00 000 0000",
    //   href: "https://wa.me/94000000000",
    //   icon: "whatsapp",
    // },
    {
      label: "GitHub",
      value: "RiviruManthilake",
      href: "https://github.com/RiviruManthilake",
      icon: "github",
    },
    {
      label: "LinkedIn",
      value: "Riviru Manthilake",
      href: "https://www.linkedin.com/in/riviru-manthilake/",
      icon: "linkedin",
    },
    // {
    //   label: "Instagram",
    //   value: "@yourhandle",
    //   href: "https://instagram.com/yourhandle",
    //   icon: "instagram",
    // },
    // {
    //   label: "Behance",
    //   value: "your portfolio",
    //   href: "https://behance.net/yourprofile",
    //   icon: "behance",
    // },
  ],
};

export const TIMELINE = [
  {
    tag: "Research",
    title: "Pre-University Research Assistant",
    place: "Multidisciplinary AI Research Centre, University of Peradeniya",
    text: "Learned how neural networks really work: designing them, training them, and building IoT hardware that feeds models with input and acts on their output. The maths from my science stream carried much of it.",
  },
  {
    tag: "Award · 2025",
    title: "Computer Technician of the Year",
    place: "Kingswood College",
    text: "Awarded for my technology work across the school’s media activities.",
  },
  {
    tag: "Leadership",
    title: "Vice President",
    place: "Kingswood Media Network",
    text: "Led the team while designing and building its official web portal: interface, backend and security. It is now maintained by the current committees.",
  },
  {
    tag: "Competitions",
    title: "Technical category champion",
    place: "All-island inter-school media competitions",
    text: "Won several championships in the technical category.",
  },
  {
    tag: "Design",
    title: "Graphic designer",
    place: "Kingswood Media Network and Kingswood Astronomical Society",
    text: "Posters, campaigns and visual identity for events, competitions and astronomy outreach.",
  },
  {
    tag: "Education",
    title: "Kingswood College",
    place: "A/L, Physical Science stream",
    text: "The mathematics and physics background that later made machine learning click.",
  },
];

export const SKILLS = [
  {
    title: "Development",
    items: [
      "Frontend and UI/UX",
      "Backend and APIs",
      "Web security",
      "Vue.js",
      "InertiaJS",
      "Laravel",
      "Astro",
      "JavaScript and TypeScript",
    ],
  },
  {
    title: "AI and hardware",
    items: [
      "Python",
      "Neural networks",
      "Model training",
      "IoT hardware",
      "AI integration",
    ],
  },
  {
    title: "Design and media",
    items: [
      "Photoshop",
      "Illustrator",
      "Premiere Pro",
      "After Effects",
      "Capcut",
      "Blender",
      "Graphic design",
      "Logo design",
      "Video editing",
      "Cinematography",
      "Creative direction",
    ],
  },
];

// TODO: change to what you really plan to learn
export const LEARNING = [
  "Deploying and optimising ML models",
  "Advanced model architectures",
  "Cinematic colour grading",
  "Real-time 3D on the web",
];

// Switch whole sections on or off
export const SECTIONS = { recognition: true };


// Visit counter (GoatCounter)
export const ANALYTICS = { goatcounter: 'riviru' };
