(function (global) {
  const THEMES = [
    {
      id: "ocean",
      name: "Ocean Blue",
      swatch: "linear-gradient(135deg, #1d4ed8, #0ea5e9)",
    },
    {
      id: "indigo",
      name: "Indigo Rose",
      swatch: "linear-gradient(135deg, #4338ca, #ec4899)",
    },
    {
      id: "emerald",
      name: "Emerald Teal",
      swatch: "linear-gradient(135deg, #0f766e, #10b981)",
    },
    {
      id: "violet",
      name: "Violet Amber",
      swatch: "linear-gradient(135deg, #6d28d9, #f59e0b)",
    },
  ];

  function createId() {
    return "id_" + Math.random().toString(36).slice(2, 10);
  }

  function createEmptyState() {
    return {
      template: "colorful",
      theme: "ocean",
      paperSize: "a4",
      personal: {
        fullName: "",
        jobTitle: "",
        email: "",
        phone: "",
        location: "",
        website: "",
        linkedin: "",
        github: "",
        photo: "",
      },
      summary: "",
      experience: [],
      education: [],
      skills: [],
      projects: [],
      certifications: [],
      languages: [],
      customSection: {
        title: "",
        content: "",
      },
    };
  }

  function createSampleState() {
    return {
      template: "colorful",
      theme: "ocean",
      paperSize: "a4",
      personal: {
        fullName: "Aarav Sharma",
        jobTitle: "Full-Stack Software Engineer",
        email: "aarav.sharma@email.com",
        phone: "+91 98765 43210",
        location: "Bengaluru, India",
        website: "aaravsharma.dev",
        linkedin: "linkedin.com/in/aaravsharma",
        github: "github.com/aaravsharma",
        photo: "",
      },
      summary:
        "Detail-oriented Full-Stack Software Engineer with 4+ years of experience building scalable web applications and cloud APIs. Passionate about clean architecture, responsive UI design, and turning complex product requirements into fast, reliable user experiences.",
      experience: [
        {
          id: createId(),
          role: "Senior Frontend Engineer",
          company: "NovaCloud Technologies",
          location: "Bengaluru, India",
          startDate: "Jul 2023",
          endDate: "",
          current: true,
          description:
            "Led redesign of the customer analytics dashboard in React & TypeScript, lifting daily active usage by 32%.\nBuilt a reusable blue-and-white component library adopted by 4 product squads, reducing UI development time by 28%.\nImproved Core Web Vitals (LCP down from 3.4s to 1.6s) through route-level code splitting and caching.",
        },
        {
          id: createId(),
          role: "Software Engineer",
          company: "BrightPulse Digital",
          location: "Pune, India",
          startDate: "Jun 2021",
          endDate: "Jun 2023",
          current: false,
          description:
            "Developed RESTful microservices using Node.js, Express, and PostgreSQL handling 2M+ monthly requests.\nAutomated CI/CD pipelines with GitHub Actions and Docker, cutting deployment lead time by 45%.\nCollaborated closely with designers and PMs in agile sprints to ship 14 customer-facing features on schedule.",
        },
      ],
      education: [
        {
          id: createId(),
          degree: "B.Tech in Computer Science",
          school: "VIT University",
          location: "Vellore, India",
          startDate: "2017",
          endDate: "2021",
          grade: "CGPA: 8.9 / 10",
          details: "Coursework: Data Structures, DBMS, Operating Systems, Web Engineering",
        },
      ],
      skills: [
        "JavaScript",
        "TypeScript",
        "React",
        "Next.js",
        "Node.js",
        "PostgreSQL",
        "HTML & CSS",
        "Tailwind CSS",
        "Docker",
        "Git & GitHub",
        "REST APIs",
        "UI/UX Design",
      ],
      projects: [
        {
          id: createId(),
          name: "TaskFlow Kanban Workspace",
          tech: "React, Node.js, WebSockets, PostgreSQL",
          link: "github.com/aaravsharma/taskflow",
          date: "2024",
          description:
            "Built a real-time collaborative project board with drag-and-drop columns, role permissions, and instant notifications for 600+ active beta users.",
        },
        {
          id: createId(),
          name: "FinSight Expense Tracker",
          tech: "TypeScript, Chart.js, Supabase",
          link: "finsight.aaravsharma.dev",
          date: "2023",
          description:
            "Designed a responsive budgeting app with automated spending categories, monthly PDF summaries, and interactive cash-flow charts.",
        },
      ],
      certifications: [
        {
          id: createId(),
          name: "AWS Certified Cloud Practitioner",
          issuer: "Amazon Web Services",
          date: "2024",
        },
        {
          id: createId(),
          name: "Meta Front-End Developer Certificate",
          issuer: "Coursera",
          date: "2022",
        },
      ],
      languages: [
        { id: createId(), name: "English", level: "Fluent" },
        { id: createId(), name: "Hindi", level: "Native" },
      ],
      customSection: {
        title: "Interests & Volunteering",
        content:
          "Volunteer mentor at CodeForGood weekend workshops\nActive open-source contributor to developer tooling\nLong-distance running & UI design systems",
      },
    };
  }

  global.ResumeData = {
    THEMES,
    createId,
    createEmptyState,
    createSampleState,
  };
})(window);
