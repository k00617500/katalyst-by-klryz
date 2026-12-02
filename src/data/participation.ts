export type AttendedSession = {
  title: string;
  date: string;
  location: string;
  dateLabel?: string;
  issued?: string;
  speaker?: string;
  summary?: string;
};

export const attendedSessions: AttendedSession[] = [
  { title: "Lakbay Likha: Digital Creative Roadshow & MSME Creative Empowerment Activity of DTI", date: "2026-04-15", dateLabel: "April 15–16, 2026", location: "Diversion 21 Hotel, Mandurriao, Iloilo City" },
  { title: "The Digital Mindset: Where Tech Aligns with Business Impact", date: "2026-09-18", issued: "2026-09-19", speaker: "Carlo Antonio T. Taleon", summary: "Aligning digital solutions with business goals, decision-making, and organizational value.", location: "West Visayas State University · Zoom" },
  { title: "flow:CTRL — Business Process Management and Process Automation", date: "2026-09-25", issued: "2026-09-25", speaker: "Ms. Giselle M. Cuenca", summary: "Improving workflows and reducing repetitive work through BPM and process automation.", location: "West Visayas State University · Zoom" },
  { title: "LEVEL UP: Where Risk Meets Data", date: "2026-09-26", issued: "2026-09-26", speaker: "Ms. Aubrey Saycon", summary: "Cybersecurity for information systems professionals: risks, data protection, and system safeguards.", location: "West Visayas State University · Zoom" },
  { title: "Governing the Future: The Ethics of AI", date: "2026-09-26", issued: "2026-09-26", speaker: "Mr. Albert Anthony D. Gavino", summary: "Responsible AI use, with a focus on fairness, transparency, accountability, and privacy.", location: "West Visayas State University · Zoom" },
  { title: "RELX | AI Summit 2026", date: "2026-10-09", location: "3/F Richmonde Tower, 8 Enterprise Road, Iloilo Business Park, Mandurriao, Iloilo City" },
  { title: "CTRL + AI: Reboot Reality", date: "2026-10-24", issued: "2026-10-24", speaker: "Mr. Tae Hwan Kim", summary: "Generative AI and its role in productivity, digital innovation, and intelligent information systems.", location: "West Visayas State University · Zoom" },
  { title: "MASTERKEY: Governing Data, Ensuring Quality, Mastering Information", date: "2026-10-24", speaker: "Mr. Marvin Philip Tejada", summary: "Data governance, data quality, and master data management for data integrity and organizational decision-making.", location: "West Visayas State University · Zoom" },
  { title: "Living on the Edge: How Federated Learning and Edge AI are Revolutionizing Data Science", date: "2026-10-31", speaker: "Dr. Qazi Waqas Khan", summary: "Edge AI, federated learning, their real-world applications, and the future direction of data science.", location: "West Visayas State University · Zoom" },
  { title: "Python Programming with AI Integration", date: "2026-11-23", issued: "2026-11-23", summary: "A 4-hour session conducted by the Department of Information and Communications Technology (DICT) Region VI through its ICT Literacy and Competency Development Bureau.", location: "DICT Region VI · Zoom" },
];
