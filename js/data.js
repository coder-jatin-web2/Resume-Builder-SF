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
      template: "academic",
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
      template: "academic",
      theme: "ocean",
      paperSize: "a4",
      personal: {
        fullName: "Jatin Chourasiya",
        jobTitle: "Web Developer & Computing Student",
        email: "jatin.chourasiya.dev@example.com",
        phone: "+91 91234 56789",
        location: "Jaipur, Rajasthan",
        website: "jatinchourasiya.me",
        linkedin: "linkedin.com/in/jatin-chourasiya-demo",
        github: "github.com/jatin-demo-dev",
        photo: "",
      },
      summary:
        "Enthusiastic Web Developer and undergraduate computing student passionate about crafting clean, responsive web apps and dependable backend APIs. Focused on practical problem solving, collaborative teamwork, and shipping user-friendly products that make everyday tasks simpler.",
      experience: [
        {
          id: createId(),
          role: "Frontend Developer Intern",
          company: "PixelNest Web Studio",
          location: "Jaipur, Rajasthan",
          startDate: "May 2025",
          endDate: "Aug 2025",
          current: false,
          description:
            "Built responsive landing pages and interactive forms using HTML, CSS, JavaScript, and React.\nOptimized mobile layouts and image loading, improving page performance across budget smartphones.\nPartnered with designers during weekly sprints to polish accessibility and UI consistency.",
        },
      ],
      education: [
        {
          id: createId(),
          degree: "Bachelor of Computer Applications (BCA)",
          school: "Aravalli Institute of Computing, Jaipur",
          location: "Jaipur, Rajasthan",
          startDate: "2023",
          endDate: "2027",
          grade: "CGPA: 8.6 / 10",
          details: "Coursework: Web Technologies, Database Systems, Operating Systems, Algorithms",
        },
        {
          id: createId(),
          degree: "Class XII (Science & Mathematics) — CBSE",
          school: "Sunrise Public Senior Secondary School",
          location: "Kota, Rajasthan",
          startDate: "2022",
          endDate: "2023",
          grade: "Percentage: 84%",
          details: "",
        },
      ],
      skills: [
        "JavaScript",
        "TypeScript",
        "Python",
        "React",
        "HTML & CSS",
        "Node.js",
        "PostgreSQL",
        "Supabase",
        "Git & GitHub",
        "Docker",
        "REST APIs",
        "Problem Solving",
      ],
      projects: [
        {
          id: createId(),
          name: "Campus Notes Hub",
          tech: "React, Supabase, Tailwind CSS",
          link: "github.com/jatin-demo-dev/campus-notes",
          date: "2025",
          description:
            "Created a searchable study-notes portal where students can filter PDFs by semester, bookmark topics, and sync preferences online.",
        },
        {
          id: createId(),
          name: "QuickBill Invoice Generator",
          tech: "JavaScript, HTML5, CSS3, PDF Export",
          link: "quickbill.jatinchourasiya.me",
          date: "2024",
          description:
            "Developed a lightweight billing web tool for small shops with automatic tax calculation, itemized templates, and instant PDF receipts.",
        },
      ],
      certifications: [
        {
          id: createId(),
          name: "Responsive Web Design Certification",
          issuer: "freeCodeCamp",
          date: "2024",
        },
        {
          id: createId(),
          name: "SQL & Relational Databases Badge",
          issuer: "HackerRank",
          date: "2025",
        },
      ],
      languages: [
        { id: createId(), name: "English", level: "Fluent" },
        { id: createId(), name: "Hindi", level: "Native" },
      ],
      customSection: {
        title: "Achievements & Activities",
        content:
          "First Runner-Up at Jaipur College Web Hackathon 2025 (Team Lead)\nStudent volunteer coordinator for weekend coding & UI design meetups\nPublished 3 live web projects built for classmates and local communities",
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
