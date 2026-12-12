import type { WritingTaskSpec } from "../types/exam";

const SHARED_ANNOUNCEMENT =
  "Announcement: “Community Clean-Up Day — Saturday 14 June, 9:00–12:00. Meet at the library square. Gloves, bags and refreshments are provided. Families and volunteers of all ages are welcome.”";

export const WRITING_TASKS: WritingTaskSpec[] = [
  {
    id: "task1_1",
    pageLabel: "Page 1 · Task 1.1",
    title: "Informal Email",
    cefrLevel: "B1",
    targetWordsMin: 40,
    targetWordsMax: 60,
    targetLabel: "~50 words",
    recommendedMinutes: 5,
    senderOrContext: "From: You · To: Sam (a close friend)",
    promptSubject: "Subject: Community Clean-Up Day this Saturday!",
    promptBody: [
      `Theme: Community Clean-Up Day. ${SHARED_ANNOUNCEMENT}`,
      "Write a short informal email to your friend Sam. Invite Sam to join you, say why you are taking part, and ask if Sam can help for an hour.",
    ],
    requirements: [
      "Use a friendly, informal tone for a close friend.",
      "React to the same clean-up announcement as Task 1.2.",
      "Include an invitation, a reason for joining and a clear request.",
      "Write approximately 50 words.",
    ],
  },
  {
    id: "task1_2",
    pageLabel: "Page 2 · Task 1.2",
    title: "Formal Email",
    cefrLevel: "B2",
    targetWordsMin: 120,
    targetWordsMax: 150,
    targetLabel: "120–150 words",
    recommendedMinutes: 15,
    senderOrContext: "To: Neighbourhood Council, Clean-Up Coordinator",
    promptSubject: "Subject: Community Clean-Up Day — questions and suggestions",
    promptBody: [
      `Theme: Community Clean-Up Day. ${SHARED_ANNOUNCEMENT}`,
      "Write a formal email to the organiser. Confirm your arrival time, ask about equipment, safety arrangements and parking, and make one sensible suggestion for involving more local families.",
    ],
    requirements: [
      "Use the same Community Clean-Up Day theme as Task 1.1.",
      "Maintain a polite, formal register throughout.",
      "Address arrival, equipment/safety and one practical suggestion.",
      "Write between 120 and 150 words.",
    ],
  },
  {
    id: "task2",
    pageLabel: "Page 3 · Task 2",
    title: "Discursive Essay",
    cefrLevel: "B2–C1",
    targetWordsMin: 180,
    targetWordsMax: 220,
    targetLabel: "180–200+ words",
    recommendedMinutes: 40,
    senderOrContext: "CEFR Multilevel Academic Writing Task 2",
    promptSubject: "Topic: Remote Work vs. Urban Office Hubs",
    promptBody: [
      "Many organizations now allow knowledge workers to work remotely full-time rather than commuting to central city offices. Some analysts argue this lowers emissions and improves work-life balance, while others warn it weakens mentorship and local urban economies.",
      "Discuss both viewpoints and give your own reasoned conclusion.",
    ],
    requirements: [
      "Structure with a clear introduction, balanced body paragraphs, and conclusion.",
      "Use cohesive linking devices and precise academic vocabulary.",
      "Write 180–200+ words, supporting your opinion with reasons and examples.",
    ],
  },
];
