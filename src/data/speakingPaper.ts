import type { SpeakingPartSpec } from "../types/exam";

export const SPEAKING_PARTS: SpeakingPartSpec[] = [
  {
    id: "part1_1",
    partNumber: 1,
    title: "Part 1.1 · Personal Questions",
    cefrLevel: "B1–B2",
    durationHint: "5 seconds preparation · 30 seconds per question",
    prepSeconds: 5,
    speakSeconds: 30,
    instructions:
      "Answer each personal question naturally. You have five seconds to prepare and thirty seconds to speak for every question. Give a reason or a short example.",
    questions: [
      {
        id: "sp-1-1a",
        label: "Question 1.1",
        promptText:
          "Tell me about the area where you live. What do you like most about it?",
        prepSeconds: 5,
        speakSeconds: 30,
      },
      {
        id: "sp-1-1b",
        label: "Question 1.2",
        promptText:
          "How do you usually travel to work or study, and why do you choose that method?",
        prepSeconds: 5,
        speakSeconds: 30,
      },
      {
        id: "sp-1-1c",
        label: "Question 1.3",
        promptText:
          "What kind of websites, apps or books do you use to improve your English?",
        prepSeconds: 5,
        speakSeconds: 30,
      },
    ],
  },
  {
    id: "part1_2",
    partNumber: 2,
    title: "Part 1.2 · Comparing Pictures",
    cefrLevel: "B2",
    durationHint: "10 seconds preparation · 45 seconds per question",
    prepSeconds: 10,
    speakSeconds: 45,
    setPrepSeconds: 60,
    instructions:
      "Look at the two related pictures. You have ten seconds to prepare for each question and forty-five seconds to answer. Alternatively, use the optional one-minute preparation for the whole set before you begin.",
    visuals: [
      {
        src: "/images/speaking-commute.svg",
        alt: "Visual A: a crowded commuter train platform at rush hour, with passengers waiting beside an open train.",
        label: "Visual A · Commuting to a city workplace",
      },
      {
        src: "/images/speaking-home.svg",
        alt: "Visual B: a person working quietly at a home desk beside a window, with a laptop, plants and a coffee cup.",
        label: "Visual B · Working from home",
      },
    ],
    questions: [
      {
        id: "sp-1-2a",
        label: "Question 1.2.1",
        promptText:
          "Compare the two pictures. What is happening in each place, and how are the situations similar or different?",
        prepSeconds: 10,
        speakSeconds: 45,
      },
      {
        id: "sp-1-2b",
        label: "Question 1.2.2",
        promptText:
          "What are the advantages and disadvantages of working in these two environments?",
        prepSeconds: 10,
        speakSeconds: 45,
      },
      {
        id: "sp-1-2c",
        label: "Question 1.2.3",
        promptText:
          "Which situation would you prefer for your own work or studies, and why?",
        prepSeconds: 10,
        speakSeconds: 45,
      },
    ],
  },
  {
    id: "part2",
    partNumber: 3,
    title: "Part 2 · Long Turn (Cue Card)",
    cefrLevel: "B2–C1",
    durationHint: "1 minute preparation · 2 minutes speaking",
    prepSeconds: 60,
    speakSeconds: 120,
    instructions:
      "You have one minute to prepare notes from the cue card. Then speak continuously for up to two minutes. The picture set may help you generate ideas.",
    visuals: [
      {
        src: "/images/speaking-community.svg",
        alt: "A four-panel picture set showing volunteers gardening, a street market, children reading in a library and people repairing bicycles.",
        label: "Picture set · Community spaces and shared activities",
      },
    ],
    questions: [
      {
        id: "sp-2",
        label: "Cue Card",
        promptText: "Describe a community project that improved a public space.",
        cuePoints: [
          "What the project was called and where it took place",
          "Who organised it, who took part and what changed",
          "Why it was important for local people",
        ],
        prepSeconds: 60,
        speakSeconds: 120,
      },
    ],
  },
  {
    id: "part3",
    partNumber: 4,
    title: "Part 3 · Discussion & Debate",
    cefrLevel: "C1",
    durationHint: "1 minute preparation · 2 minutes speaking",
    prepSeconds: 60,
    speakSeconds: 120,
    instructions:
      "Read the statement and the pros and cons table. You have one minute to prepare. Then present a balanced argument for up to two minutes, discussing both sides before giving your conclusion.",
    debate: {
      statement:
        "Technology has made city centres less important for work and social life.",
      pros: [
        "Remote work reduces commuting time, cost and emissions.",
        "People can study, shop and socialise online from anywhere.",
        "Flexible schedules can connect teams across different countries.",
      ],
      cons: [
        "City shops, theatres and cafés may lose customers and income.",
        "Informal teamwork, mentoring and networking become more difficult.",
        "People without fast internet or a quiet home space are disadvantaged.",
      ],
    },
    questions: [
      {
        id: "sp-3",
        label: "Debate Presentation",
        promptText:
          "Discuss both sides of the statement. Present a balanced argument, support your ideas with clear examples, and give your own conclusion.",
        prepSeconds: 60,
        speakSeconds: 120,
      },
    ],
  },
];
