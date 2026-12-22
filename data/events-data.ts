export type MonthCode =
  | "JAN"
  | "FEB"
  | "MAR"
  | "APR"
  | "MAY"
  | "JUN"
  | "JUL"
  | "AUG"
  | "SEP"
  | "OCT"
  | "NOV"
  | "DEC";

export const MONTH_NAMES: Record<MonthCode, string> = {
  JAN: "JANUARY",
  FEB: "FEBRUARY",
  MAR: "MARCH",
  APR: "APRIL",
  MAY: "MAY",
  JUN: "JUNE",
  JUL: "JULY",
  AUG: "AUGUST",
  SEP: "SEPTEMBER",
  OCT: "OCTOBER",
  NOV: "NOVEMBER",
  DEC: "DECEMBER",
};

export const ALL_MONTH_CODES: MonthCode[] = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

export interface MilestoneLink {
  label: string;
  url: string;
}

export interface MilestoneItem {
  id?: string;
  month: MonthCode;
  fullMonth?: string;
  dateLabel?: string;
  eventType?: string;
  title?: string;
  image?: string;
  events?: string[];
  achievements?: string[];
  links?: MilestoneLink[];
}

export interface YearMilestones {
  year: number;
  label?: string;
  description?: string;
  milestones: MilestoneItem[];
}

/**
 * Checks if a milestone item has meaningful content.
 * A milestone is considered to have a value if it has at least one non-empty event or achievement.
 */
export function hasMilestoneValue(milestone: MilestoneItem): boolean {
  if (!milestone) return false;

  const hasEvents =
    Array.isArray(milestone.events) &&
    milestone.events.some((e) => typeof e === "string" && e.trim().length > 0);

  const hasAchievements =
    Array.isArray(milestone.achievements) &&
    milestone.achievements.some(
      (a) => typeof a === "string" && a.trim().length > 0
    );

  const hasTitleAndDetails =
    typeof milestone.title === "string" &&
    milestone.title.trim().length > 0 &&
    (hasEvents || hasAchievements || Boolean(milestone.image));

  return hasEvents || hasAchievements || hasTitleAndDetails;
}

/**
 * Checks if a year has at least one milestone with value.
 */
export function hasYearValue(yearData: YearMilestones): boolean {
  if (!yearData || !Array.isArray(yearData.milestones)) return false;
  return yearData.milestones.some((m) => hasMilestoneValue(m));
}

export const MAX_DESCRIPTION_SENTENCES = 5;

const sentenceSegmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter("en", { granularity: "sentence" })
    : null;

export function splitSentences(text: string): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  // Protect single-letter initials and dotted acronyms (e.g. "P.", "I.T.") from splitting
  const masked = cleaned.replace(/\b([A-Za-z])\.(?=\s|[A-Za-z]\.)/g, "$1\u0000");
  const rawSegments = sentenceSegmenter
    ? Array.from(sentenceSegmenter.segment(masked), (s) => s.segment.trim())
    : masked.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) ?? [masked];
  return rawSegments
    .map((s) => s.replace(/\u0000/g, ".").trim())
    .filter(Boolean);
}

export function countSentences(text: string): number {
  return splitSentences(text).length;
}

export function limitSentences(
  text: string,
  maxSentences = MAX_DESCRIPTION_SENTENCES
): string {
  const sentences = splitSentences(text);
  if (sentences.length <= maxSentences) return text.trim();
  return sentences
    .slice(0, maxSentences)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Cleans up the year and milestone data and only keeps entries with actual values. Missing labels, full month names, and IDs are added automatically.
 */
export function getVisibleEventsData(
  data: YearMilestones[] = EVENTS_DATA
): YearMilestones[] {
  return data
    .filter((y) => hasYearValue(y))
    .map((y) => ({
      ...y,
      label: y.label || y.year.toString(),
      description: y.description ? limitSentences(y.description) : undefined,
      milestones: y.milestones
        .filter((m) => hasMilestoneValue(m))
        .map((m, idx) => ({
          ...m,
          id: m.id || `${y.year}-${m.month.toLowerCase()}-${idx}`,
          fullMonth: m.fullMonth || MONTH_NAMES[m.month] || m.month,
          title:
            m.title || `${y.year} ${MONTH_NAMES[m.month] || m.month} Milestone`,
          events: (m.events || [])
            .filter((e) => typeof e === "string" && e.trim().length > 0)
            .map((e) => limitSentences(e)),
          achievements: (m.achievements || [])
            .filter((a) => typeof a === "string" && a.trim().length > 0)
            .map((a) => limitSentences(a)),
          links: (m.links || []).filter(
            (l) =>
              l &&
              typeof l.label === "string" &&
              l.label.trim().length > 0 &&
              typeof l.url === "string" &&
              l.url.trim().length > 0
          ),
        })),
    }));
}

/**
 * Helper to generate a fresh 12-month empty template for any year.
 */
export function createEmptyYear(year: number, description = ""): YearMilestones {
  return {
    year,
    label: year.toString(),
    description: description || `Milestones and achievements for ${year}.`,
    milestones: ALL_MONTH_CODES.map((month) => ({
      month,
      title: "",
      events: [],
      achievements: [],
      links: [],
    })),
  };
}

export const EVENTS_DATA: YearMilestones[] = [
  {
    year: 2023,
    label: "2023",
    description:
      "Probationary member examinations, orientation, and the launch of Programmers' Den weekly sessions.",
    milestones: [
      {
        id: "2023-sep-16",
        month: "SEP",
        dateLabel: "SEP 16",
        fullMonth: "SEP 16, 2023",
        eventType: "Membership Activity",
        title: "PD Snapshot: Probationary Member Examination",
        image: "/assets/about-pics/carousel-1.png",
        events: [
          "Programmers' Den tested the skills of its recruits as they aspire to become official members of the organization.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02HkDAdiWeGB6ydeVjG3NB6DCrmQFxzn8Gn8qsjPHuBVUpmKUinVcgZL1wF86TJGXtl",
          },
        ],
      },
      {
        id: "2023-sep-23",
        month: "SEP",
        dateLabel: "SEP 23",
        fullMonth: "SEP 23, 2023",
        eventType: "Orientation / Weekly Session",
        title: "Orientation and First Weekly Session",
        image: "/assets/about-pics/carousel-2.png",
        events: [
          "Official and probationary members attended the orientation and first weekly session, learning UI/UX fundamentals through Figma.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02SLkj8tspGdGb7x1d1zne56ksdFmwewLuaiTRHzeGt9jQGWQbPpJYHq8wQdtVvsBHl",
          },
        ],
      },
    ],
  },
  {
    year: 2024,
    label: "2024",
    description:
      "Community tournaments and student engagement across the College of Computer Studies.",
    milestones: [
      {
        id: "2024-oct-17",
        month: "OCT",
        dateLabel: "OCT 17",
        fullMonth: "OCT 17, 2024",
        eventType: "Gaming Tournament",
        title: "Tekken Tournament",
        image: "/assets/about-pics/carousel-3.png",
        events: [
          "24 players competed in Room R222 using a double elimination bracket, with CCS students filling the room to cheer.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02s9AJ4EVRpmwqXDXPm6yAN6CwNPiRQfyUXLRbVM2e4ubLe1KxEfkxh4MywDsLzjVnl",
          },
        ],
      },
    ],
  },
  {
    year: 2025,
    label: "2025",
    description:
      "Weekly workshops, RAITE 2025, PD Hackathon, Foundation Week, and new community platforms.",
    milestones: [
      {
        id: "2025-feb-17",
        month: "FEB",
        dateLabel: "FEB 17",
        fullMonth: "FEB 17, 2025",
        eventType: "Weekly Session / Workshop",
        title: "HTML and CSS: Recreating Instagram (Web and App Session #1)",
        image: "/assets/about-pics/carousel-1.png",
        events: [
          "First session of the semester by the Web and App Development team. VP of Development King Paolo Franco introduced HTML and CSS basics by recreating Instagram, and shared useful sites and shortcuts to reduce redundant markup.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/profile/100064363975146/search/?q=Session%231",
          },
        ],
      },
      {
        id: "2025-apr-07",
        month: "APR",
        dateLabel: "APR 7",
        fullMonth: "APR 7, 2025",
        eventType: "Weekly Session / Workshop",
        title: "Figma Basics! UI/UX and Prototyping (Multimedia & Web/App Session #2)",
        image: "/assets/about-pics/carousel-2.png",
        events: [
          "Led by VP of Multimedia Kharl P. Asuncion for the Multimedia and Web and App teams. Covered creating icons, variables, components, and interactions in Figma.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/profile/100064363975146/search/?q=Session%232",
          },
        ],
      },
      {
        id: "2025-apr-22",
        month: "APR",
        dateLabel: "APR 22",
        fullMonth: "APR 22, 2025",
        eventType: "Weekly Session / Workshop",
        title: "Game Dev Session #4 & Multimedia Session #3: Rigging 3D Models in Blender",
        image: "/assets/about-pics/carousel-3.png",
        events: [
          "Led by Darrel Joshua Ocampo, former VP of Multimedia. Covered vertex groups, bones, keyframing, and good practices for preparing models for animation and game development.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/profile/100064363975146/search/?q=Session%234",
          },
        ],
      },
      {
        id: "2025-aug-23",
        month: "AUG",
        dateLabel: "AUG 23",
        fullMonth: "AUG 23, 2025",
        eventType: "Weekly Session / Workshop",
        title: "The First Ping: CCNA Fundamentals",
        image: "/assets/about-pics/carousel-4.png",
        events: [
          "Webinar supporting second-year students taking the subject. King Paolo Franco guided the installation of Cisco Packet Tracer and basic device configuration; Mark Louis Cadiente covered switch and router configuration.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/photo?fbid=1197896132365841&set=pcb.1197897089032412",
          },
        ],
      },
      {
        id: "2025-sep-23",
        month: "SEP",
        dateLabel: "SEP 23",
        fullMonth: "SEP 23, 2025",
        eventType: "Weekly Session / Workshop",
        title: "Session #05: Decompiling C Programs for Dummies",
        image: "/assets/about-pics/carousel-5.png",
        events: [
          "Led by Carl Lawrence Muldong (VP of Competitive Programming). Covered why use C, Bash terminal on Linux, compiling C, gdb and assembly analysis, a password-copying program demo, and a basic buffer overflow demo.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid03xgg2SdrwWgmfXx72k7pNNQjCwPjEHD8KfKWdCJkcPs8hQFJEssnps1hopRpNCF1l",
          },
        ],
      },
      {
        id: "2025-oct-06",
        month: "OCT",
        dateLabel: "OCT 6",
        fullMonth: "OCT 6, 2025",
        eventType: "Weekly Session / Workshop",
        title: "Session #06: Web Development Starter Kit",
        image: "/assets/about-pics/carousel-6.png",
        events: [
          "Led by Luis Armann Barba and Kyran Emmanuel Solomon. Introduced HTML and CSS basics: page structure, links, tables, forms, transitions, animations, and responsive layouts.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02DNBpo5Mm35d9BpQSxqmr1LyMA8UusxD5vmy5FJ6oR1YPqGdBhh4gpYVwNfFQ8pFdl",
          },
        ],
      },
      {
        id: "2025-oct-07",
        month: "OCT",
        dateLabel: "OCT 7",
        fullMonth: "OCT 7, 2025",
        eventType: "Weekly Session / Workshop",
        title: "Session #07: Program with Java: Learn the Basics",
        image: "/assets/about-pics/carousel-7.jpg",
        events: [
          "Led by Evon Christian Espenilla, Ragiam Blue Habana, and Arvince Kerr Villegas. Covered Java syntax, variables, control flow, arrays, methods, OOP concepts, and exception handling.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid0pLDkP5Kr8SUfvVzPXRw7fTMag1DD9NBg8HA8LqTywKvLswp21jowrfmPrvm6rgeUl",
          },
        ],
      },
      {
        id: "2025-oct-14",
        month: "OCT",
        dateLabel: "OCT 14–17",
        fullMonth: "OCT 14–17, 2025",
        eventType: "Foundation Week Booth",
        title: "Potato Den Is Back (Foundation Week)",
        image: "/assets/about-pics/about-hero-img.png",
        events: [
          "Fries, drinks, and potato treats at Heroes' Park, TSU Main Campus, Booth 11 (near the main hallway).",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid031z7y6AUrNrNVroqwYbaPw2ngorbfU8EgjJCRayd188symQUh9G1xqapAH2iixjFfl",
          },
        ],
      },
      {
        id: "2025-oct-17",
        month: "OCT",
        dateLabel: "OCT 17",
        fullMonth: "OCT 17, 2025",
        eventType: "Inter-School Competition",
        title: "RAITE 2025 (Regional Assembly on IT Education)",
        image: "/assets/about-pics/carousel-1.png",
        events: [
          "ProgDen members competed in ITS Cloud Computing, Micro Short Film, CodeChum Programming Challenge, and Hackathon at Nueva Ecija University of Science and Technology – Sumacab Campus, Cabanatuan City. Theme: \"I.T. Beyond Tomorrow: Shaping the Digital Frontier.\"",
        ],
        links: [
          {
            label: "View Facebook Reel",
            url: "https://www.facebook.com/reel/824242356669629",
          },
        ],
      },
      {
        id: "2025-oct-18",
        month: "OCT",
        dateLabel: "OCT 18",
        fullMonth: "OCT 18, 2025",
        eventType: "Hackathon",
        title: "PD Hackathon 2025: Evaluation Day",
        image: "/assets/about-pics/carousel-2.png",
        events: [
          "Teams presented solutions on the theme \"Battling Corruption.\" Sponsor AtmosMed Pharmacy CEO Clarke Plumo served as one of the evaluators.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02QLfVDTbPQpbW1Gar2yfHjC6TaHNMdLYmMzkuUjypofSg275FwmRppPS49faqjQNsl",
          },
        ],
      },
      {
        id: "2025-nov-17",
        month: "NOV",
        dateLabel: "NOV 17",
        fullMonth: "NOV 17, 2025",
        eventType: "Weekly Session / Workshop",
        title: "Session #08: Figmalized: From Idea to Interface",
        image: "/assets/about-pics/carousel-3.png",
        events: [
          "Led by President Kharl Asuncion. UI/UX fundamentals in Figma: wireframes, components and variants, animations, prototyping, and a hands-on activity.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02kdjKeaVDYC7rrpLjAJWAg5wK7k2MqPLmaXu4FooBrBYRdDXfWG6N7Xbm2E3JGcU7l",
          },
        ],
      },
      {
        id: "2025-nov-24",
        month: "NOV",
        dateLabel: "NOV 24–DEC 4",
        fullMonth: "NOV 24–28 & DEC 4, 2025",
        eventType: "External Competition / Seminar-Workshop",
        title: "DTI-TSU Business Pitching Competition",
        image: "/assets/about-pics/carousel-4.png",
        events: [
          "ProgDen members Eithan Mathew Malonzo and Kharl Asuncion, with CBA teammate Renerie Dela Cruz, attended seminar-workshops at Tarlac State University – Lucinda Campus and built a WebApp for their business pitch.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02YZ3D1VkJxbuWCJyS1fNDXVFVCA1WqMUQtMJyWhTNHDN17mNEAVyCxACnseRpSfr3l",
          },
        ],
      },
      {
        id: "2025-dec-01",
        month: "DEC",
        dateLabel: "DEC 1",
        fullMonth: "DEC 1, 2025",
        eventType: "Weekly Session / Workshop",
        title: "Session #09: Multimedia Creative Design Basics for Dummies",
        image: "/assets/about-pics/carousel-5.png",
        events: [
          "Led by Christian Kevin Macale and Brigitte Tamondong. Covered layouts and composition, color theory and lighting, shape language, typography, storytelling, and user experience.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid0yhKf4wd4ur85JSnAqJFAmVWHdU2YEqB36jZe7ux2PCPjUd5BYZsRx4LnyNjCZ1U6l",
          },
        ],
      },
      {
        id: "2025-dec-06",
        month: "DEC",
        dateLabel: "DEC 6",
        fullMonth: "DEC 6, 2025",
        eventType: "Weekly Session / Workshop",
        title: "Session #10: Build Your PC! (PC Maintenance)",
        image: "/assets/about-pics/carousel-6.png",
        events: [
          "Facilitated by Darrel Joshua Ocampo. Covered assembling and disassembling a PC, GPU disassembly, and troubleshooting common problems in new builds.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02c3x9hHgfiDt7yWESs6mjWFZZXskCLHS1gXXXthNKRPnSaqq5DucFJMjuS6nzVbMvl",
          },
        ],
      },
      {
        id: "2025-dec-09",
        month: "DEC",
        dateLabel: "DEC 9",
        fullMonth: "DEC 9, 2025",
        eventType: "Advocacy / Community Event",
        title: "Ligtas na Espasyo 2025",
        image: "/assets/about-pics/carousel-7.jpg",
        events: [
          "With the Safe Space Society and other organizations. Theme \"Kumot: Where We Hid, Where We Healed, Where We Rise.\" Included World AIDS Day candle lighting, human rights and HIV/AIDS seminars, and the \"Beklaban\" lip sync competition.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02VeCZCAvjhYo3pWa1yuuoZmUEPpg25CFikDjhmg4wTina2tPAibiFjMiDqAmXx3mcl",
          },
        ],
      },
      {
        id: "2025-quiccstions",
        month: "DEC",
        dateLabel: "WEEKLY",
        fullMonth: "EVERY FRIDAY (2025)",
        eventType: "Competition / Online Quiz",
        title: "QuiCCStions Overdrive (PD x CCS Student Council)",
        image: "/assets/about-pics/carousel-1.png",
        events: [
          "Weekly 4-item programming quiz on the TSU Red Hawk's Nest Discord server. Cash prizes up to ₱500; first 50 submissions counted; scored on accuracy and speed with a weekly leaderboard on the ProgDen website.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/TSUCCSSC/posts/pfbid02H5mXtNqyUYLoUptvVgpodM9oCcpiu8itZhkDN3NfWsTBPpKjae1nAuhFqGe9ww69l",
          },
        ],
      },
      {
        id: "2025-website-launch",
        month: "DEC",
        dateLabel: "2025",
        fullMonth: "DATE NOT STATED",
        eventType: "Announcement / Launch",
        title: "Launch of the New Programmers' Den Website",
        image: "/assets/about-pics/carousel-2.png",
        events: [
          "Announced the new website with Home, About, Perks, Projects, and Join pages.",
        ],
        links: [
          {
            label: "View Facebook Reel",
            url: "https://www.facebook.com/reel/1300074111655998/",
          },
        ],
      },
      {
        id: "2025-raite-institutions",
        month: "OCT",
        dateLabel: "PRE-OCT 17",
        fullMonth: "BEFORE OCT 17, 2025",
        eventType: "Announcement",
        title: "Meet the Participating Institutions: RAITE 2025",
        image: "/assets/about-pics/carousel-3.png",
        events: [
          "Introduced the institutions joining the RAITE 2025 event, held October 17, 2025 at Nueva Ecija University of Science and Technology – Sumacab Campus.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02wvt5Qb7UikqLzwmJxSxwnqBA7T6GFZmZ3Gh5rwS17MXPSaLY36hVh4c2QmK2gPXl",
          },
        ],
      },
      {
        id: "2025-hackathon-winners",
        month: "OCT",
        dateLabel: "POST-OCT 18",
        fullMonth: "AFTER OCT 18, 2025",
        eventType: "Hackathon Results",
        title: "PD Hackathon 2025 Winners",
        image: "/assets/about-pics/carousel-4.png",
        achievements: [
          "Winners of the hackathon on the theme \"Battling Corruption,\" who built functional systems within seven days of development.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02fYD3DPpBD9dJiydcKozkXCxznkV4UHCWEoU4CFi6JtLB8wbF1JYv16fLRErUxtjUl",
          },
        ],
      },
      {
        id: "2025-tekken8-winners",
        month: "DEC",
        dateLabel: "2025",
        fullMonth: "DATE NOT STATED",
        eventType: "Gaming Tournament Results",
        title: "Tekken 8 Tournament 2025: Winners",
        image: "/assets/about-pics/carousel-5.png",
        achievements: [
          "Grand Finals winners — 1st: Jazztin Reeve J. Quiballo; 2nd: Jamier Andrei Go; 3rd: Diego Derich C. Somintac.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid0FcFvcunbzj81uJ8FLQj6jJRniGAuUonPvyXdp9QbwLtYM6fFBteiFcB2indB4cVul",
          },
        ],
      },
      {
        id: "2025-pdmc-launch",
        month: "DEC",
        dateLabel: "2025",
        fullMonth: "DATE NOT STATED",
        eventType: "Announcement / Launch",
        title: "PDMC Server Soft Launch (\"What Blocky Blocky?\")",
        image: "/assets/about-pics/carousel-6.png",
        events: [
          "Launch of the official Minecraft server hosted by Programmers' Den.",
        ],
        links: [
          {
            label: "View Facebook Reel",
            url: "https://www.facebook.com/reel/2270537733385688",
          },
        ],
      },
    ],
  },
  {
    year: 2026,
    label: "2026",
    description:
      "Freshmen sessions, The Jungle Den booth, Git/Web workshops, esports victories, and Pseudo REM.",
    milestones: [
      {
        id: "2026-jul-27",
        month: "JUL",
        dateLabel: "JUL 27",
        fullMonth: "JUL 27, 2026",
        eventType: "Weekly Session / Workshop",
        title: "Session #01: Java Programming for Freshmen",
        image: "/assets/about-pics/carousel-1.png",
        events: [
          "Open to all TSU-CCS students, held at the CCS Discord Server – AVR. Speaker: Kharl Asuncion. Covered programming foundations and essential Java concepts.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02DAB681yeko93AhafmXaqocvYUmvQX4GUhb3WRYZeEdnnAxtDjM8862DEULS7Lh8Yl",
          },
        ],
      },
      {
        id: "2026-jul-28",
        month: "JUL",
        dateLabel: "JUL 28",
        fullMonth: "JUL 28, 2026",
        eventType: "Orientation / Booth Event",
        title: "Meet & Greet 2026 (The Jungle Den booth)",
        image: "/assets/about-pics/carousel-2.png",
        events: [
          "The Jungle Den booth served ice-cold juices and added custom stickers to gear, connecting with new and familiar faces.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02RvBY1J4XPJZnxWuWdhkhHDWzRMBrWATG6nj6T79zKJtfHBKkZkPPDtbh7HZuppTQl",
          },
        ],
      },
      {
        id: "2026-aug-10",
        month: "AUG",
        dateLabel: "AUG 10",
        fullMonth: "AUG 10, 2026",
        eventType: "Weekly Session / Workshop",
        title: "Session #02: UI/UX Basics in Figma",
        image: "/assets/about-pics/carousel-3.png",
        events: [
          "Open to all TSU-CCS students, CCS Discord Server – AVR. Speakers: Kharl Asuncion (President) and Charmaine Bamba (VP of Multimedia). Covered UI/UX fundamentals, Figma tools, and interactive prototyping.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02bVJCoTNxHohoPpsEofE5PnzwcrmC4s3jum3YhdaKZzFnZWsXGqwKSAtVkL66jX5Fl",
          },
        ],
      },
      {
        id: "2026-aug-17",
        month: "AUG",
        dateLabel: "AUG 17",
        fullMonth: "AUG 17, 2026",
        eventType: "Weekly Session / Workshop",
        title: "Session #03: Showcasing Work: An Introduction to Web Portfolios",
        image: "/assets/about-pics/carousel-4.png",
        events: [
          "Exclusive to PD members, held at the PD Discord – Web Dev channel. Led by VP of Development Mark Louis Cadiente. Covered personal developer branding, portfolio structures, and design principles.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02D5G3tu1nykZu4Rd3dh244TBHTXduFL8y4XcvpNycvTZE92NRpDre6VR7Z5v2vKugl",
          },
        ],
      },
      {
        id: "2026-aug-22",
        month: "AUG",
        dateLabel: "AUG 22",
        fullMonth: "AUG 22, 2026",
        eventType: "Weekly Session / Workshop",
        title: "Session #04: Bringing Ideas to Life: An Introduction to 3D Modeling in Blender",
        image: "/assets/about-pics/carousel-5.png",
        events: [
          "Speaker: Game Dev Team Leader Darrel Joshua Ocampo. Covered Blender's UI, basic transforms, low-poly models, shaders, and camera angles.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02WYwy64Tt75Wcq7FUmLCx3oyZT4DwqbhxeHNPWcDJeQ2qjLSKfZvdE5zzEJJBeQ45l",
          },
        ],
      },
      {
        id: "2026-sep-14",
        month: "SEP",
        dateLabel: "SEP 14",
        fullMonth: "SEP 14, 2026",
        eventType: "Weekly Session / Workshop",
        title: "Session #05: Git Good in Git and GitHub",
        image: "/assets/about-pics/carousel-6.png",
        events: [
          "Open to all TSU-CCS students, CCS Discord Server – Lobby. Led by Auditor Steven Manapsal. Covered version control, repository setup, staging, committing, and collaborating via GitHub.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid0AxqVEvrbi3yGT4s8BDprLjKzB3o4HjT95546DupLzcWbDrPp1ZbeCPUX14m4JYxQl",
          },
        ],
      },
      {
        id: "2026-oct-02",
        month: "OCT",
        dateLabel: "OCT 2–4",
        fullMonth: "OCT 2–4, 2026",
        eventType: "Gaming Tournament",
        title: "DRAFTED: Clash of the Loremasters (Mobile Legends Tournament)",
        image: "/assets/about-pics/carousel-7.jpg",
        events: [
          "Hosted by TSU Junior Philippine Institute of Accountants with the North and Central Luzon Esports Council.",
        ],
        achievements: [
          "Den members (Team Red Chicks) placed 1st runner-up despite little practice time.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid0xUZ71cZ7KytGDrSJSiB2ZWC9UbsRcDzWsK2DezHroBxywUjTcEg8PHVvjsJfX6Fnl",
          },
        ],
      },
      {
        id: "2026-oct-11",
        month: "OCT",
        dateLabel: "OCT 11",
        fullMonth: "OCT 11, 2026",
        eventType: "Weekly Session / Workshop",
        title: "Session #06: Code Your First Webpage with HTML and CSS",
        image: "/assets/about-pics/about-hero-img.png",
        events: [
          "Open to everyone, CCS Discord – Lobby. Led by VP of Development Apprentice Eithan Mathew Malonzo. Hands-on code-along from basic HTML structure to advanced CSS styling, with a live project showcase.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02VSWoEVArNFABkRiPWkk8Fa5HY3ENpbMKAyU78nzHxLYHQ5VFX4uXZ1kqndujtt6Wl",
          },
        ],
      },
      {
        id: "2026-pseudo-rem",
        month: "DEC",
        dateLabel: "2026",
        fullMonth: "DATE NOT STATED",
        eventType: "Announcement",
        title: "Welcome the Official Mascot: Pseudo REM",
        image: "/assets/about-pics/about-pd-logo-3.png",
        events: [
          "Introduced Pseudo REM, the official mascot of Programmers' Den.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02tA2RPUHxDbabttb9XjcfhkvDxTrSgk3uCXD7kJti6rYLLCFckUG8zhKxEfj4LsRml",
          },
        ],
      },
      {
        id: "2026-potato-den",
        month: "OCT",
        dateLabel: "FOUNDATION",
        fullMonth: "FOUNDATION WEEK 2026",
        eventType: "Foundation Week Booth",
        title: "Potato Den Is Back!",
        image: "/assets/about-pics/carousel-1.png",
        events: [
          "Flavored fries, hashbrowns, drinks, and karaoke, plus new items: henna tattoos, stickers, pins, mojos, and tech minigames.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/1546640424158075:1111002211389264",
          },
        ],
      },
      {
        id: "2026-ctrl-create",
        month: "DEC",
        dateLabel: "2026",
        fullMonth: "DATE NOT STATED",
        eventType: "Competition / Workshop",
        title: "[CTRL + CREATE] UI/UX Figma Competition",
        image: "/assets/about-pics/carousel-2.png",
        events: [
          "In collaboration with the CCS Student Council and in partnership with the College of Architecture and Fine Arts (CAFA). Speaker: John Sebastian P. Mangilin.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid0PeFscTbqWNDfsKmew23Q1GvKywbns1AXcqzdkNc48Yg3LWpjBGfDbdcHJTC6KfLal",
          },
        ],
      },
      {
        id: "2026-ctrl-create-results",
        month: "DEC",
        dateLabel: "2026",
        fullMonth: "DATE NOT STATED",
        eventType: "Competition Results",
        title: "[CTRL + CREATE] Figma Competition Results",
        image: "/assets/about-pics/carousel-3.png",
        achievements: [
          "Announcement of the winners of the UI/UX Figma Competition.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid0HEcfN1st71qA2s8pSo5VCtMpbECeJ9KH44D7uDBeEumomSNfhZJFxrhtkx9Xd8n1l",
          },
        ],
      },
      {
        id: "2026-neccsus-hackfest",
        month: "DEC",
        dateLabel: "2026",
        fullMonth: "DATE NOT STATED",
        eventType: "Hackathon Results",
        title: "NeCCSus HackFest 2026 Winners",
        image: "/assets/about-pics/carousel-4.png",
        achievements: [
          "Congratulations to the winning teams of NeCCSus HackFest 2026.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02pnKZQHopaSVepv69ry5YuUEc2Kg33dMudwu3soE27tdGtuhyX7ToEvg2h6yXGv3dl",
          },
        ],
      },
      {
        id: "2026-linkedin-launch",
        month: "DEC",
        dateLabel: "2026",
        fullMonth: "DATE NOT STATED",
        eventType: "Announcement",
        title: "New Platform, Same Den: Programmers' Den Joins LinkedIn",
        image: "/assets/about-pics/carousel-5.png",
        events: [
          "CCS Programmers' Den joined LinkedIn (and is on Instagram) to share project showcases, merchandise, sessions, and events.",
        ],
        links: [
          {
            label: "View Facebook Post",
            url: "https://www.facebook.com/ccsprogrammersden/posts/pfbid02TXzbqPNvrfarBjs6orzL6mXg4keTvmYyZJNKdguuMrhXLnmonYReVYLg6L5dYLYdl",
          },
        ],
      },
    ],
  },
];
