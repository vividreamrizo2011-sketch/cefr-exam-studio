import type { ListeningCue, ListeningPart } from "../types/exam";
import script from "./listeningScript.json";

export const LISTENING_AUDIO_FILE = "/audio/cefr-listening-paper.mp3";
export const LISTENING_AUDIO_PLAYS = 2;

export const LISTENING_SCRIPT: ListeningCue[] = script as ListeningCue[];

export const LISTENING_PARTS: ListeningPart[] = [
  {
    id: "listening-part-1",
    partNumber: 1,
    title: "Part 1: Short Dialogues & Monologues",
    cefrRange: "B1–B2",
    instructions:
      "You will hear eight short recordings. For Questions 1–8, choose the best answer, A, B or C.",
    questions: [
      {
        id: "l-p1-q1",
        number: 1,
        prompt: "Which platform will the 10:20 train to Oxford leave from?",
        options: [
          { key: "A", text: "Platform 3" },
          { key: "B", text: "Platform 4" },
          { key: "C", text: "Platform 6" },
        ],
        correctKey: "C",
        questionType: "mcq",
        explanation:
          "The announcement says the train will depart from platform six, not platform three.",
      },
      {
        id: "l-p1-q2",
        number: 2,
        prompt: "What should library members do to renew a book?",
        options: [
          { key: "A", text: "Phone the help desk" },
          { key: "B", text: "Use the online account" },
          { key: "C", text: "Visit the library before Friday" },
        ],
        correctKey: "B",
        questionType: "mcq",
        explanation:
          "The voicemail asks members to use their online account rather than calling the help desk.",
      },
      {
        id: "l-p1-q3",
        number: 3,
        prompt: "What will the woman do?",
        options: [
          { key: "A", text: "Join a swimming session" },
          { key: "B", text: "Book a personal training session" },
          { key: "C", text: "Attend a later yoga class" },
        ],
        correctKey: "B",
        questionType: "mcq",
        explanation:
          "She has not brought swimming things, so she decides to book a personal training session for tomorrow.",
      },
      {
        id: "l-p1-q4",
        number: 4,
        prompt: "When will the woman begin at the café?",
        options: [
          { key: "A", text: "Saturday morning" },
          { key: "B", text: "Sunday afternoon" },
          { key: "C", text: "Monday evening" },
        ],
        correctKey: "B",
        questionType: "mcq",
        explanation:
          "The interviewer agrees she can come on Sunday afternoon for training.",
      },
      {
        id: "l-p1-q5",
        number: 5,
        prompt: "What are ferry passengers advised to do?",
        options: [
          { key: "A", text: "Wait at the ferry terminal" },
          { key: "B", text: "Take the number 14 bus" },
          { key: "C", text: "Request a refund at the port" },
        ],
        correctKey: "B",
        questionType: "mcq",
        explanation:
          "The travel report says passengers can use the number fourteen bus.",
      },
      {
        id: "l-p1-q6",
        number: 6,
        prompt: "Where will the budget meeting take place?",
        options: [
          { key: "A", text: "Room 4" },
          { key: "B", text: "Room 12" },
          { key: "C", text: "The café" },
        ],
        correctKey: "A",
        questionType: "mcq",
        explanation:
          "Priya says the meeting has moved from Room 12 to Room 4.",
      },
      {
        id: "l-p1-q7",
        number: 7,
        prompt: "What are museum visitors asked not to do?",
        options: [
          { key: "A", text: "Touch the paintings" },
          { key: "B", text: "Use a camera flash" },
          { key: "C", text: "Take large bags upstairs" },
        ],
        correctKey: "B",
        questionType: "mcq",
        explanation:
          "Photography is allowed, but visitors must switch off their flash.",
      },
      {
        id: "l-p1-q8",
        number: 8,
        prompt: "What should people bring to the bike workshop?",
        options: [
          { key: "A", text: "Their own tools" },
          { key: "B", text: "Their bicycle" },
          { key: "C", text: "A booking form" },
        ],
        correctKey: "B",
        questionType: "mcq",
        explanation:
          "The workshop leader says to bring your bicycle and a helmet; tools are provided.",
      },
    ],
  },
  {
    id: "listening-part-2",
    partNumber: 2,
    title: "Part 2: Note & Form Completion",
    cefrRange: "B1–B2",
    instructions:
      "You will hear a telephone conversation about volunteering at an arts festival. Complete the notes for Questions 9–14 with ONE word or a short phrase.",
    gapSegments: [
      {
        type: "text",
        content:
          "Riverside Arts Festival — Volunteer Notes\n\nFestival dates: Friday 12 – Sunday 14 ",
      },
      {
        type: "gap",
        gapId: "l-p2-g9",
        number: 9,
        acceptedAnswers: ["july"],
        hint: "month",
      },
      {
        type: "text",
        content: "\nFirst-day meeting point: ",
      },
      {
        type: "gap",
        gapId: "l-p2-g10",
        number: 10,
        acceptedAnswers: ["town", "town hall"],
        hint: "place",
      },
      {
        type: "text",
        content: " Hall\nTraining session: ",
      },
      {
        type: "gap",
        gapId: "l-p2-g11",
        number: 11,
        acceptedAnswers: ["wednesday"],
        hint: "day",
      },
      {
        type: "text",
        content: " evening, 7 p.m.\nT-shirt size: ",
      },
      {
        type: "gap",
        gapId: "l-p2-g12",
        number: 12,
        acceptedAnswers: ["medium", "m"],
        hint: "size",
      },
      {
        type: "text",
        content: "\nMain duty: helping at the ",
      },
      {
        type: "gap",
        gapId: "l-p2-g13",
        number: 13,
        acceptedAnswers: ["information", "info"],
        hint: "desk",
      },
      {
        type: "text",
        content: " desk\nPlease bring: a reusable ",
      },
      {
        type: "gap",
        gapId: "l-p2-g14",
        number: 14,
        acceptedAnswers: ["water"],
        hint: "bottle",
      },
      {
        type: "text",
        content: " bottle",
      },
    ],
  },
  {
    id: "listening-part-3",
    partNumber: 3,
    title: "Part 3: Matching Speakers",
    cefrRange: "B2",
    instructions:
      "You will hear four speakers talking about reducing food waste. Match each speaker (Questions 15–18) with the statement that best summarises their opinion. There are two extra statements.",
    matchingLabel: "Statements A–F",
    matchingOptions: [
      {
        key: "A",
        text: "It saves money as well as helping the environment.",
      },
      {
        key: "B",
        text: "It works best when local businesses are involved.",
      },
      {
        key: "C",
        text: "It is most effective when children learn about it at school.",
      },
      {
        key: "D",
        text: "It is easier to achieve in a small community.",
      },
      {
        key: "E",
        text: "It has changed the way the speaker plans meals.",
      },
      {
        key: "F",
        text: "It needs clearer public information to become widespread.",
      },
    ],
    questions: [
      {
        id: "l-p3-q15",
        number: 15,
        prompt: "Speaker 1",
        correctKey: "E",
        questionType: "matching",
        explanation:
          "Speaker 1 now plans every meal on Sunday and checks the fridge before shopping.",
      },
      {
        id: "l-p3-q16",
        number: 16,
        prompt: "Speaker 2",
        correctKey: "C",
        questionType: "matching",
        explanation:
          "Speaker 2 describes a primary school project that teaches children about food waste.",
      },
      {
        id: "l-p3-q17",
        number: 17,
        prompt: "Speaker 3",
        correctKey: "D",
        questionType: "matching",
        explanation:
          "Speaker 3 says sharing is easier in a village where everyone knows everyone.",
      },
      {
        id: "l-p3-q18",
        number: 18,
        prompt: "Speaker 4",
        correctKey: "F",
        questionType: "matching",
        explanation:
          "Speaker 4 calls for simple labels and a public campaign to explain food waste.",
      },
    ],
  },
  {
    id: "listening-part-4",
    partNumber: 4,
    title: "Part 4: Map & Plan Labelling",
    cefrRange: "B2",
    instructions:
      "You will hear a guide describing a new community centre. For Questions 19–23, choose the correct area (A–E) on the plan for each facility.",
    visualSrc: "/images/listening-community-centre.svg",
    visualAlt:
      "Site plan of a community centre with five lettered areas, a main entrance, reception, stairs, lift and rooftop terrace.",
    visualCaption: "Community centre site plan — not to scale",
    questions: [
      {
        id: "l-p4-q19",
        number: 19,
        prompt: "Where will the café be located?",
        options: [
          { key: "A", text: "Area A" },
          { key: "B", text: "Area B" },
          { key: "C", text: "Area C" },
          { key: "D", text: "Area D" },
          { key: "E", text: "Area E" },
        ],
        correctKey: "B",
        questionType: "mcq",
        explanation:
          "The guide says the café will be in the room to the left of reception.",
      },
      {
        id: "l-p4-q20",
        number: 20,
        prompt: "Where will the children's play area be located?",
        options: [
          { key: "A", text: "Area A" },
          { key: "B", text: "Area B" },
          { key: "C", text: "Area C" },
          { key: "D", text: "Area D" },
          { key: "E", text: "Area E" },
        ],
        correctKey: "D",
        questionType: "mcq",
        explanation:
          "The courtyard behind reception is being turned into the children's play area.",
      },
      {
        id: "l-p4-q21",
        number: 21,
        prompt: "Where will the quiet study room be located?",
        options: [
          { key: "A", text: "Area A" },
          { key: "B", text: "Area B" },
          { key: "C", text: "Area C" },
          { key: "D", text: "Area D" },
          { key: "E", text: "Area E" },
        ],
        correctKey: "C",
        questionType: "mcq",
        explanation:
          "The quiet study room is upstairs on the west side, next to the lift.",
      },
      {
        id: "l-p4-q22",
        number: 22,
        prompt: "Where will the sports hall be located?",
        options: [
          { key: "A", text: "Area A" },
          { key: "B", text: "Area B" },
          { key: "C", text: "Area C" },
          { key: "D", text: "Area D" },
          { key: "E", text: "Area E" },
        ],
        correctKey: "A",
        questionType: "mcq",
        explanation:
          "The sports hall will be the large hall in the east wing.",
      },
      {
        id: "l-p4-q23",
        number: 23,
        prompt: "Where will the rooftop garden be located?",
        options: [
          { key: "A", text: "Area A" },
          { key: "B", text: "Area B" },
          { key: "C", text: "Area C" },
          { key: "D", text: "Area D" },
          { key: "E", text: "Area E" },
        ],
        correctKey: "E",
        questionType: "mcq",
        explanation:
          "The rooftop garden will be above the café and will provide outdoor seating.",
      },
    ],
  },
  {
    id: "listening-part-5",
    partNumber: 5,
    title: "Part 5: Multiple Choice — Three Extracts",
    cefrRange: "B2–C1",
    instructions:
      "You will hear three longer extracts. For Questions 24–29, choose the best answer, A, B or C.",
    questions: [
      {
        id: "l-p5-q24",
        number: 24,
        prompt:
          "According to Dr Patel, what is the biggest unexpected benefit of pedestrian zones?",
        options: [
          { key: "A", text: "Cleaner air in the city centre" },
          { key: "B", text: "More customers for shops" },
          { key: "C", text: "Fewer delivery vans" },
        ],
        correctKey: "B",
        questionType: "mcq",
        explanation:
          "Dr Patel says the biggest surprise is economic: shops see more customers because people stay longer.",
      },
      {
        id: "l-p5-q25",
        number: 25,
        prompt: "What must cities plan carefully?",
        options: [
          { key: "A", text: "Shop opening hours" },
          { key: "B", text: "Early-morning deliveries" },
          { key: "C", text: "Public transport tickets" },
        ],
        correctKey: "B",
        questionType: "mcq",
        explanation:
          "He warns that vans must be able to reach businesses early in the morning.",
      },
      {
        id: "l-p5-q26",
        number: 26,
        prompt: "What does the speaker say about sleep?",
        options: [
          { key: "A", text: "It helps the brain consolidate information." },
          { key: "B", text: "It is less important than extra revision." },
          { key: "C", text: "It should be avoided before an exam." },
        ],
        correctKey: "A",
        questionType: "mcq",
        explanation:
          "The speaker says sleep is when the brain consolidates new information.",
      },
      {
        id: "l-p5-q27",
        number: 27,
        prompt: "What is the effect of sacrificing sleep to study?",
        options: [
          { key: "A", text: "Better memory the next day" },
          { key: "B", text: "Reduced concentration" },
          { key: "C", text: "More consistent performance" },
        ],
        correctKey: "B",
        questionType: "mcq",
        explanation:
          "The speaker says it usually reduces concentration the next day.",
      },
      {
        id: "l-p5-q28",
        number: 28,
        prompt: "What has the man found difficult during his placement?",
        options: [
          { key: "A", text: "Presenting ideas to clients" },
          { key: "B", text: "Managing his time" },
          { key: "C", text: "Understanding the software" },
        ],
        correctKey: "B",
        questionType: "mcq",
        explanation:
          "He spends too long on small design details and has started using a timer.",
      },
      {
        id: "l-p5-q29",
        number: 29,
        prompt: "What will the man do in September?",
        options: [
          { key: "A", text: "Start a paid internship" },
          { key: "B", text: "Return to university" },
          { key: "C", text: "Apply for another design studio" },
        ],
        correctKey: "A",
        questionType: "mcq",
        explanation:
          "The studio has asked him to return for a paid internship in September.",
      },
    ],
  },
  {
    id: "listening-part-6",
    partNumber: 6,
    title: "Part 6: Lecture Summary Completion",
    cefrRange: "B2–C1",
    instructions:
      "You will hear a short lecture about citizen science. Complete the summary for Questions 30–35 with ONE word or a short phrase.",
    gapSegments: [
      {
        type: "text",
        content:
          "Citizen science projects invite ordinary people to collect ",
      },
      {
        type: "gap",
        gapId: "l-p6-g30",
        number: 30,
        acceptedAnswers: ["data", "information"],
        hint: "noun",
      },
      {
        type: "text",
        content:
          " about the natural world. The most successful schemes use simple ",
      },
      {
        type: "gap",
        gapId: "l-p6-g31",
        number: 31,
        acceptedAnswers: ["mobile apps", "apps", "mobile applications"],
        hint: "technology",
      },
      {
        type: "text",
        content:
          " so that volunteers can record what they see without special training. Scientists value the enormous ",
      },
      {
        type: "gap",
        gapId: "l-p6-g32",
        number: 32,
        acceptedAnswers: ["volume", "amount", "quantity"],
        hint: "noun",
      },
      {
        type: "text",
        content:
          " of observations, which would be impossible for a small research team to gather alone. In cities, volunteers often monitor ",
      },
      {
        type: "gap",
        gapId: "l-p6-g33",
        number: 33,
        acceptedAnswers: ["air quality", "air pollution", "pollution"],
        hint: "environment",
      },
      {
        type: "text",
        content:
          " to help planners understand pollution. To keep people involved, organisers share ",
      },
      {
        type: "gap",
        gapId: "l-p6-g34",
        number: 34,
        acceptedAnswers: ["results", "findings"],
        hint: "noun",
      },
      {
        type: "text",
        content:
          " regularly and explain how the data is used. However, researchers must check the data carefully, because some records lack ",
      },
      {
        type: "gap",
        gapId: "l-p6-g35",
        number: 35,
        acceptedAnswers: ["accuracy", "reliability"],
        hint: "noun",
      },
      {
        type: "text",
        content: ".",
      },
    ],
  },
];

export const LISTENING_TOTAL_QUESTIONS = LISTENING_PARTS.reduce(
  (total, part) =>
    total +
    (part.questions?.length ?? 0) +
    (part.gapSegments?.filter((segment) => segment.type === "gap").length ?? 0),
  0
);
