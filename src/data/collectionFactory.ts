import type {
  ChoiceQuestion,
  ExamCollection,
  GapSegment,
  ListeningCue,
  ListeningPart,
  ModuleScoreMap,
  ReadingPart,
  SpeakingPartSpec,
  WritingTaskSpec,
} from "../types/exam";
import {
  COLLECTION_TOPICS,
  collectionIdForNumber,
  type CollectionTopic,
} from "./collectionCatalog";
import { LISTENING_PARTS, LISTENING_SCRIPT } from "./listeningPaper";
import { READING_PARTS } from "./readingPaper";
import { SPEAKING_PARTS } from "./speakingPaper";
import { WRITING_TASKS } from "./writingPaper";

const VENUES = [
  "Riverside Hall",
  "The Old Library",
  "Meadow Centre",
  "Harbour Rooms",
  "Northgate Institute",
  "The Glasshouse",
  "Civic Hall",
  "Mill Lane Centre",
  "The Foundry",
  "Parkview Pavilion",
];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const ROOMS = ["Room 4", "Room 7", "Room 12", "the Garden Room", "the Studio"];

const TIMES = ["6 p.m.", "6.30 p.m.", "7 p.m.", "7.30 p.m.", "8 p.m."];

const ITEMS = [
  "water bottle",
  "notebook",
  "pair of gloves",
  "reusable cup",
  "small torch",
];

const SIZES = ["small", "medium", "large"];

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function rotate<T>(items: T[], by: number): T[] {
  if (items.length === 0) return items;
  const offset = ((by % items.length) + items.length) % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

function titleLower(topic: CollectionTopic): string {
  return topic.title.toLowerCase();
}

function venueFor(number: number): string {
  return VENUES[(number - 1) % VENUES.length];
}

function monthFor(number: number): string {
  return MONTHS[(number + 2) % MONTHS.length];
}

function dayFor(number: number, offset = 0): number {
  return 8 + ((number * 3 + offset) % 18);
}

function eventName(topic: CollectionTopic): string {
  return `${topic.title} Community Weekend`;
}

function eventDate(topic: CollectionTopic): string {
  return `${WEEKDAYS[(topic.number + 3) % 7]} ${dayFor(topic.number)}–${WEEKDAYS[(topic.number + 5) % 7]} ${dayFor(topic.number, 2)} ${monthFor(topic.number)}`;
}

function readingTotal(parts: ReadingPart[]): number {
  return parts.reduce(
    (total, part) =>
      total +
      (part.questions?.length ?? 0) +
      (part.gapSegments?.filter((segment) => segment.type === "gap").length ?? 0),
    0
  );
}

function listeningTotal(parts: ListeningPart[]): number {
  return parts.reduce(
    (total, part) =>
      total +
      (part.questions?.length ?? 0) +
      (part.gapSegments?.filter((segment) => segment.type === "gap").length ?? 0),
    0
  );
}

function placeCorrectOption(
  id: string,
  number: number,
  correct: string,
  wrong: string[]
): { options: { key: string; text: string }[]; correctKey: string } {
  const all = [correct, ...wrong];
  const idHash = [...`${id}|${number}|${correct}|${wrong.join("|")}`].reduce(
    (sum, ch) => sum + ch.charCodeAt(0),
    0
  );
  const offset = (number + idHash) % all.length;
  const rotated = rotate(all, offset);
  const correctIndex = (all.length - offset) % all.length;
  return {
    options: rotated.map((text, index) => ({
      key: String.fromCharCode(65 + index),
      text,
    })),
    correctKey: String.fromCharCode(65 + correctIndex),
  };
}

function mcq(
  id: string,
  number: number,
  prompt: string,
  correct: string,
  wrong: [string, string, string],
  explanation: string
): ChoiceQuestion {
  const placed = placeCorrectOption(id, number, correct, wrong);
  return {
    id,
    number,
    prompt,
    options: placed.options,
    correctKey: placed.correctKey,
    questionType: "mcq",
    explanation,
  };
}

function mcqThree(
  id: string,
  number: number,
  prompt: string,
  correct: string,
  wrong: [string, string],
  explanation: string
): ChoiceQuestion {
  const placed = placeCorrectOption(id, number, correct, wrong);
  return {
    id,
    number,
    prompt,
    options: placed.options,
    correctKey: placed.correctKey,
    questionType: "mcq",
    explanation,
  };
}

function tfng(
  id: string,
  number: number,
  prompt: string,
  correctKey: "T" | "F" | "NG",
  explanation: string
): ChoiceQuestion {
  return {
    id,
    number,
    prompt,
    options: [
      { key: "T", text: "True" },
      { key: "F", text: "False" },
      { key: "NG", text: "Not Given" },
    ],
    correctKey,
    questionType: "tfng",
    explanation,
  };
}

function textSegment(content: string): GapSegment {
  return { type: "text", content };
}

function gapSegment(
  gapId: string,
  number: number,
  acceptedAnswers: string[]
): GapSegment {
  return { type: "gap", gapId, number, acceptedAnswers };
}

function withShuffledKeys(
  items: { key: string; text: string }[],
  correctKeys: string[],
  number: number
): { options: { key: string; text: string }[]; mapping: Map<string, string> } {
  const keys = items.map((_, index) => String.fromCharCode(65 + index));
  const rotated = rotate(keys, number + 3);
  const options = items
    .map((item, index) => ({
      key: rotated[index],
      text: item.text,
    }))
    .sort((a, b) => a.key.localeCompare(b.key));
  const mapping = new Map<string, string>();
  items.forEach((item, index) => mapping.set(item.key, rotated[index]));
  return { options, mapping };
}

function buildGapPassage(topic: CollectionTopic): ReadingPart {
  const variants = [
    {
      words: ["niche", "practical", "benefits", "pressure", "consult", "thrive"],
      opening: "was once treated as a",
      response: "response to local needs",
      gain: "the",
      gainEnd: "it can bring",
      risk: "the",
      riskEnd: "that rapid growth can place on public services",
      action: "Successful projects",
      actionEnd: "residents before making changes",
      end: "well beyond its first pilot",
    },
    {
      words: ["unusual", "affordable", "advantages", "opposition", "involve", "expand"],
      opening: "was once seen as an",
      response: "option for ordinary households",
      gain: "the",
      gainEnd: "it offers to local people",
      risk: "the",
      riskEnd: "that new projects often meet from established groups",
      action: "The strongest schemes",
      actionEnd: "residents at an early stage",
      end: "into neighbouring areas",
    },
    {
      words: ["specialist", "valuable", "rewards", "risks", "cooperate", "last"],
      opening: "was once considered a",
      response: "investment for the whole community",
      gain: "the",
      gainEnd: "that come from working together",
      risk: "the",
      riskEnd: "involved in rapid expansion",
      action: "Experienced organisers",
      actionEnd: "with schools, businesses and volunteers",
      end: "long after the first project ends",
    },
    {
      words: ["experimental", "accessible", "gains", "costs", "plan", "grow"],
      opening: "was once dismissed as an",
      response: "choice for people on low incomes",
      gain: "the",
      gainEnd: "that can be shared across a neighbourhood",
      risk: "the",
      riskEnd: "of maintaining new facilities",
      action: "Local partnerships",
      actionEnd: "carefully before spending public money",
      end: "at a pace that local services can manage",
    },
    {
      words: ["minority", "useful", "outcomes", "limits", "share", "succeed"],
      opening: "was once treated as a",
      response: "service that residents actually use",
      gain: "the",
      gainEnd: "that are easiest to measure",
      risk: "the",
      riskEnd: "of relying on a small group of volunteers",
      action: "Project leaders",
      actionEnd: "responsibility with local organisations",
      end: "without losing its community spirit",
    },
  ];
  const v = variants[(topic.number - 1) % variants.length];
  const segments: GapSegment[] = [
    textSegment(
      `In ${topic.setting}, interest in ${titleLower(topic)} ${v.opening} `
    ),
    gapSegment("r-p1-g1", 1, [v.words[0]]),
    textSegment(
      ` interest. Today, however, it is seen as ${
        /^[aeiou]/i.test(v.words[1]) ? "an" : "a"
      } `
    ),
    gapSegment("r-p1-g2", 2, [v.words[1]]),
    textSegment(
      ` ${v.response}. Supporters point to ${v.gain} `
    ),
    gapSegment("r-p1-g3", 3, [v.words[2]]),
    textSegment(` ${v.gainEnd}, from stronger communities to better use of resources. Critics warn about ${v.risk} `),
    gapSegment("r-p1-g4", 4, [v.words[3]]),
    textSegment(` ${v.riskEnd}. ${v.action} `),
    gapSegment("r-p1-g5", 5, [v.words[4]]),
    textSegment(` ${v.actionEnd} and publish clear information about their plans. With careful management, the idea can `),
    gapSegment("r-p1-g6", 6, [v.words[5]]),
    textSegment(` ${v.end}.`),
  ];
  return {
    id: "reading-part-1",
    partNumber: 1,
    title: "Part 1: Gap-Fill Passage",
    cefrRange: "B1–B2",
    instructions:
      "Read the passage below and complete gaps 1–6. Write ONE word or a short phrase in each gap.",
    passageTitle: topic.title,
    gapSegments: segments,
  };
}

function buildNoticePart(topic: CollectionTopic): ReadingPart {
  const venue = venueFor(topic.number);
  const items = [
    {
      key: "A",
      text: `Early booking — tickets for the ${eventName(topic)} cost £6 before Friday and £9 at the door. Students pay £4 with a valid card.`,
    },
    {
      key: "B",
      text: `Workshop — The practical gardening session has moved from the main hall to Room 4. Participants should bring a notebook; laptops are not provided.`,
    },
    {
      key: "C",
      text: `Access — Step-free entry to ${venue} is through the side door on Mill Lane. A hearing loop is available at reception.`,
    },
    {
      key: "D",
      text: `Volunteers — We still need two people to help set up tables on Friday evening. Training is not required.`,
    },
    {
      key: "E",
      text: `Parking — The main car park is closed for resurfacing. Visitors should use the station car park, five minutes away.`,
    },
    {
      key: "F",
      text: `Food — The café will serve vegetarian dishes all day. Please tell staff about allergies before ordering.`,
    },
    {
      key: "G",
      text: `Schedule — The opening talk will start thirty minutes later than advertised because the speaker's train is delayed.`,
    },
    {
      key: "H",
      text: `Lost property — Items found at the event can be collected from the information desk. Bring photo ID.`,
    },
  ];
  const statements = [
    {
      key: "A",
      prompt: "You can save money by booking before the event.",
      explanation: "Notice A offers a lower price before Friday.",
    },
    {
      key: "B",
      prompt: "A session has changed location and you should bring writing materials.",
      explanation: "Notice B moves the workshop to Room 4 and asks for a notebook.",
    },
    {
      key: "C",
      prompt: "There is a barrier-free entrance at a different door.",
      explanation: "Notice C describes step-free entry through the side door.",
    },
    {
      key: "D",
      prompt: "Unpaid help is wanted before the event begins.",
      explanation: "Notice D asks for volunteers on Friday evening.",
    },
    {
      key: "E",
      prompt: "The usual parking area is unavailable.",
      explanation: "Notice E says the main car park is closed.",
    },
    {
      key: "F",
      prompt: "You should mention dietary needs to staff.",
      explanation: "Notice F asks visitors to tell staff about allergies.",
    },
    {
      key: "G",
      prompt: "A talk will begin later than planned.",
      explanation: "Notice G says the opening talk is delayed.",
    },
    {
      key: "H",
      prompt: "You need identification to claim something you lost.",
      explanation: "Notice H asks for photo ID at the information desk.",
    },
  ];
  const shuffledItems = rotate(items, topic.number);
  const { options, mapping } = withShuffledKeys(shuffledItems, [], topic.number);
  const questions = statements.map((statement, index) => {
    const correctKey = mapping.get(statement.key) ?? statement.key;
    return {
      id: `r-p2-q${7 + index}`,
      number: 7 + index,
      prompt: statement.prompt,
      correctKey,
      questionType: "matching" as const,
      explanation: statement.explanation.replace(
        /^Notice [A-H] /,
        `Notice ${correctKey} `
      ),
    };
  });
  return {
    id: "reading-part-2",
    partNumber: 2,
    title: "Part 2: Matching Notices",
    cefrRange: "B1–B2",
    instructions:
      "Read the eight notices (A–H) and answer Questions 7–14. Choose the notice that matches each statement. Each notice may be used once only.",
    matchingLabel: "Notices A–H",
    matchingOptions: options,
    questions,
  };
}

function buildHeadingPart(topic: CollectionTopic): ReadingPart {
  const paragraphs = [
    `A. For many years, ${titleLower(topic)} was treated as a minority interest. In ${topic.setting}, it was discussed by specialists but rarely seen as part of ordinary life. Recently, however, rising costs and growing concern about the environment have pushed the idea into the mainstream. Local groups now compare notes, share equipment and ask councils for practical support rather than simply debating the principle.`,
    `B. The clearest argument in favour is that the approach can ${topic.benefit}. That matters because public services are under pressure and many residents want solutions they can see. Supporters also point out that projects create opportunities for people to meet, learn new skills and take responsibility for the places where they live.`,
    `C. Yet enthusiasm alone is not enough. The main difficulty is ${topic.challenge}. When projects grow quickly, they can place extra demands on staff, volunteers and local infrastructure. Some residents also worry that the benefits will go to the most confident or wealthy households unless access is planned carefully from the start.`,
    `D. The most successful schemes respond by trying to ${topic.solution}. This usually means listening before spending, testing a small idea and publishing what works. Organisers who explain their decisions clearly are more likely to keep public trust when a project has to change direction or ask for more money.`,
    `E. ${topic.example} The lesson is not that every place should copy the same model, but that local knowledge matters. A solution that works in a dense city centre may fail in a scattered coastal community. Projects improve when residents are treated as partners rather than an audience.`,
    `F. Looking ahead, the approach could ${topic.future}. That will depend less on technology than on patience: stable funding, realistic timetables and a willingness to learn from mistakes. If these conditions are met, ${titleLower(topic)} could become a normal part of community life rather than a short-lived experiment.`,
  ];
  const headingTexts = [
    "A familiar idea in a new form",
    "The practical benefits",
    "Problems that need attention",
    "Working with local people",
    "Evidence from one community",
    "What the future holds",
    "A costly failure",
    "A personal hobby",
  ];
  const options = headingTexts.map((text, index) => ({
    key: ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii"][index],
    text,
  }));
  const rotated = rotate(options, topic.number);
  const correctKeys = ["i", "ii", "iii", "iv", "v", "vi"].map((key) => {
    const text = options.find((option) => option.key === key)?.text;
    return rotated.find((option) => option.text === text)?.key ?? key;
  });
  const questions = paragraphs.map((_, index) => ({
    id: `r-p3-q${15 + index}`,
    number: 15 + index,
    prompt: `Paragraph ${String.fromCharCode(65 + index)}`,
    correctKey: correctKeys[index],
    questionType: "matching" as const,
    explanation: `Paragraph ${String.fromCharCode(65 + index)} develops the idea summarised by heading ${correctKeys[index]}.`,
  }));
  return {
    id: "reading-part-3",
    partNumber: 3,
    title: "Part 3: Matching Headings",
    cefrRange: "B2",
    instructions:
      "Read the passage and answer Questions 15–20. Choose the best heading for each paragraph (A–F). There are two extra headings.",
    matchingLabel: "Headings",
    matchingOptions: rotated,
    passageTitle: `The Changing Conversation About ${topic.title}`,
    passageParagraphs: paragraphs,
    questions,
  };
}

function buildLongTextPart(topic: CollectionTopic): ReadingPart {
  const paragraphs = [
    `For much of the last century, ${titleLower(topic)} was treated as a specialist concern. It appeared in reports and conferences, but rarely in everyday decisions. In ${topic.setting}, the situation began to change when residents noticed that familiar problems were becoming harder to ignore. A small group of volunteers organised a public meeting, collected examples from other places and invited local organisations to propose a trial.`,
    `The strongest argument for the idea is that it can ${topic.benefit}. Unlike a one-off campaign, a well-designed project changes how people use time, money and shared space. Supporters say the effects are often practical rather than dramatic: shorter journeys, lower bills, cleaner public areas or more opportunities to meet neighbours.`,
    `There are, however, real difficulties. The most frequently mentioned is ${topic.challenge}. Projects can become dependent on a handful of energetic people, and public interest may fall once the first novelty disappears. Critics also argue that schemes sometimes benefit the loudest voices while leaving quieter residents to deal with the disruption.`,
    `A more careful approach is to ${topic.solution}. This may sound modest, but it gives projects a better chance of surviving changes in funding or leadership. It also makes it easier to measure whether the promised benefits are actually appearing. Organisers who publish simple updates can correct problems before they become reasons to abandon the whole idea.`,
    `${topic.example} The example is useful because it shows both the possibilities and the limits of local action. The project did not solve every related problem, and it needed support from outside partners. Yet it gave residents concrete experience of what could work, which proved more persuasive than another abstract report.`,
    `The author's conclusion is cautious but hopeful. In the long term, ${titleLower(topic)} could ${topic.future}, but only if expectations remain realistic. It is not a substitute for national policy or sustained public investment. It is, rather, a way of making those larger decisions visible in daily life, one street or one project at a time.`,
  ];
  const questions: ChoiceQuestion[] = [
    mcq(
      "r-p4-q21",
      21,
      "What is presented as the main benefit of the idea?",
      `It can ${topic.benefit}.`,
      [
        "It guarantees that every resident will find work.",
        "It removes the need for any public funding.",
        "It can only succeed in very large cities.",
      ],
      "The second paragraph states the main benefit directly."
    ),
    mcq(
      "r-p4-q22",
      22,
      "Which difficulty is mentioned in the article?",
      `One problem is ${topic.challenge}.`,
      [
        "Local people are never interested in the project.",
        "The idea has no measurable effects at all.",
        "All decisions must be made by national government.",
      ],
      "The third paragraph identifies the main challenge."
    ),
    mcq(
      "r-p4-q23",
      23,
      "What does the article recommend?",
      `Organisers should ${topic.solution}.`,
      [
        "They should avoid speaking to residents until the project is finished.",
        "They should spend all available money in the first month.",
        "They should copy another city without making any changes.",
      ],
      "The fourth paragraph recommends this careful approach."
    ),
    mcq(
      "r-p4-q24",
      24,
      "What does the example in the article show?",
      "A local project can provide useful evidence as well as practical benefits.",
      [
        "Only governments can make a real difference.",
        "Every project should be planned for at least twenty years.",
        "Public meetings are always a waste of time.",
      ],
      "The example demonstrates both possibilities and limits."
    ),
    mcq(
      "r-p4-q25",
      25,
      "What is the author's overall conclusion?",
      `The idea may ${topic.future}, but only with realistic expectations.`,
      [
        "The idea will replace all public services.",
        "The idea should be abandoned immediately.",
        "The idea is only suitable for wealthy neighbourhoods.",
      ],
      "The final paragraph is cautious but hopeful."
    ),
    tfng(
      "r-p4-q26",
      26,
      `The article says that the idea can ${topic.benefit}.`,
      "T",
      "This benefit is stated in the second paragraph."
    ),
    tfng(
      "r-p4-q27",
      27,
      "The article claims that the idea has no serious disadvantages.",
      "F",
      "The third paragraph discusses several difficulties."
    ),
    tfng(
      "r-p4-q28",
      28,
      topic.example,
      "T",
      "This example is included in the fifth paragraph."
    ),
    tfng(
      "r-p4-q29",
      29,
      "The article includes a detailed comparison of costs with space travel.",
      "NG",
      "The article does not mention space travel or compare its costs."
    ),
  ];
  return {
    id: "reading-part-4",
    partNumber: 4,
    title: "Part 4: Long Text — Multiple Choice & True/False/Not Given",
    cefrRange: "B2–C1",
    instructions:
      "Read the article and answer Questions 21–29. Questions 21–25 are multiple choice. Questions 26–29 require True, False or Not Given.",
    passageTitle: `Rethinking ${topic.title}`,
    passageParagraphs: paragraphs,
    questions,
  };
}

function buildSummaryPart(topic: CollectionTopic): ReadingPart {
  const variants = [
    {
      words: ["benefits", "pressure", "consult", "evidence", "changes", "normal"],
      frame: [
        `Supporters argue that ${titleLower(topic)} can bring real `,
        ` to local people. Critics warn that rapid growth may put `,
        ` on services and infrastructure. Projects should therefore `,
        ` residents and collect `,
        ` about what works. The example from ${topic.setting} shows that small `,
        ` can have a wide impact. In future, the idea could become a `,
        ` part of community life.`,
      ],
    },
    {
      words: ["advantages", "strain", "involve", "data", "improvements", "familiar"],
      frame: [
        `The main `,
        ` of ${titleLower(topic)} are practical rather than theoretical. However, expansion can create `,
        ` on volunteers and public services. Organisers should `,
        ` residents early and use reliable `,
        ` to judge progress. Small `,
        ` can make a visible difference, and the idea may eventually become `,
        ` in many communities.`,
      ],
    },
    {
      words: ["gains", "demands", "engage", "results", "projects", "standard"],
      frame: [
        `The potential `,
        ` of ${titleLower(topic)} are widely recognised. Yet rapid growth places new `,
        ` on local organisations. The best response is to `,
        ` residents in planning and publish clear `,
        ` about costs and outcomes. Successful `,
        ` are often small at first. Over time, the approach could become a `,
        ` part of public life.`,
      ],
    },
  ];
  const v = variants[(topic.number - 1) % variants.length];
  const segments: GapSegment[] = [
    textSegment(v.frame[0]),
    gapSegment("r-p5-g30", 30, [v.words[0]]),
    textSegment(v.frame[1]),
    gapSegment("r-p5-g31", 31, [v.words[1]]),
    textSegment(v.frame[2]),
    gapSegment("r-p5-g32", 32, [v.words[2]]),
    textSegment(v.frame[3]),
    gapSegment("r-p5-g33", 33, [v.words[3]]),
    textSegment(v.frame[4]),
    gapSegment("r-p5-g34", 34, [v.words[4]]),
    textSegment(v.frame[5]),
    gapSegment("r-p5-g35", 35, [v.words[5]]),
    textSegment(v.frame[6]),
  ];
  return {
    id: "reading-part-5",
    partNumber: 5,
    title: "Part 5: Summary Completion",
    cefrRange: "B2–C1",
    instructions:
      "Complete the summary using words from the article. Write ONE word or a short phrase for each gap (30–35).",
    passageTitle: `Summary: ${topic.title}`,
    gapSegments: segments,
  };
}

function buildReading(topic: CollectionTopic) {
  const parts = [
    buildGapPassage(topic),
    buildNoticePart(topic),
    buildHeadingPart(topic),
    buildLongTextPart(topic),
    buildSummaryPart(topic),
  ];
  return { parts, totalQuestions: readingTotal(parts) };
}

// ---------------------------------------------------------------------------
// Listening
// ---------------------------------------------------------------------------

function scenarioRegistration(
  topic: CollectionTopic,
  number: number
): { cues: ListeningCue[]; question: ChoiceQuestion } {
  const room = ROOMS[number % ROOMS.length];
  const venue = venueFor(number);
  return {
    cues: [
      {
        speaker: "Woman",
        text: `Hello, I'm here for the ${eventName(topic)}. Where should I collect my badge?`,
      },
      {
        speaker: "Man",
        text: `The registration desk has moved to ${room} because the main hall is being prepared. You'll also need to sign the attendance sheet.`,
      },
    ],
    question: mcqThree(
      `l-p1-q1`,
      1,
      "Where should the woman collect her badge?",
      room,
      [venue, "the main hall"],
      `The man says the registration desk has moved to ${room}.`
    ),
  };
}

function scenarioBriefing(
  topic: CollectionTopic,
  number: number
): { cues: ListeningCue[]; question: ChoiceQuestion } {
  const time = TIMES[number % TIMES.length];
  return {
    cues: [
      {
        speaker: "Woman",
        text: `I'm volunteering at the ${eventName(topic)} on Saturday. What time does the briefing start?`,
      },
      {
        speaker: "Man",
        text: `The briefing starts at ${time}, but please arrive fifteen minutes earlier so we can give you a T-shirt and show you the fire exits.`,
      },
    ],
    question: mcqThree(
      "l-p1-q2",
      2,
      "When does the volunteer briefing start?",
      time,
      ["one hour later", "the previous evening"],
      `The man says the briefing starts at ${time}.`
    ),
  };
}

function scenarioWorkshop(
  topic: CollectionTopic,
  number: number
): { cues: ListeningCue[]; question: ChoiceQuestion } {
  const weekday = WEEKDAYS[(number + 2) % 5];
  return {
    cues: [
      {
        speaker: "Caller",
        text: `I'd like to join the practical gardening workshop at the ${topic.title} event. Is it on Saturday?`,
      },
      {
        speaker: "Organiser",
        text: `The Saturday session is full, but we've added another on ${weekday} at 6 p.m. It covers the same material.`,
      },
    ],
    question: mcqThree(
      "l-p1-q3",
      3,
      "When is the available workshop?",
      `${weekday} evening`,
      ["Saturday morning", "Sunday afternoon"],
      `The organiser says the new session is on ${weekday} at 6 p.m.`
    ),
  };
}

function scenarioTravel(
  topic: CollectionTopic,
  number: number
): { cues: ListeningCue[]; question: ChoiceQuestion } {
  const platform = 2 + (number % 6);
  return {
    cues: [
      {
        speaker: "Announcement",
        text: `The 10:20 train to ${venueFor(number)} will leave from platform ${platform}, not platform ${platform + 1} as shown on the screen. Passengers should allow extra time to reach the platform.`,
      },
    ],
    question: mcqThree(
      "l-p1-q4",
      4,
      "Which platform will the train leave from?",
      `Platform ${platform}`,
      [`Platform ${platform + 1}`, "Platform 1"],
      `The announcement corrects the screen and gives platform ${platform}.`
    ),
  };
}

function scenarioBring(
  topic: CollectionTopic,
  number: number
): { cues: ListeningCue[]; question: ChoiceQuestion } {
  const item = ITEMS[(number + 1) % ITEMS.length];
  return {
    cues: [
      {
        speaker: "Organiser",
        text: `For the practical session at the ${eventName(topic)}, please bring a ${item}. We'll provide tools, gloves and refreshments.`,
      },
    ],
    question: mcqThree(
      "l-p1-q5",
      5,
      "What should participants bring?",
      `A ${item}`,
      ["Their own tools", "A booking form"],
      `The organiser asks participants to bring a ${item}; tools are provided.`
    ),
  };
}

function scenarioRoomChange(
  topic: CollectionTopic,
  number: number
): { cues: ListeningCue[]; question: ChoiceQuestion } {
  const room = ROOMS[(number + 2) % ROOMS.length];
  return {
    cues: [
      {
        speaker: "Announcement",
        text: `The talk on ${titleLower(topic)} has moved from Room 12 to ${room}. The start time is unchanged.`,
      },
    ],
    question: mcqThree(
      "l-p1-q6",
      6,
      "Where will the talk take place?",
      room,
      ["Room 12", "the main hall"],
      `The announcement says the talk has moved to ${room}.`
    ),
  };
}

function scenarioFood(
  topic: CollectionTopic,
  number: number
): { cues: ListeningCue[]; question: ChoiceQuestion } {
  return {
    cues: [
      {
        speaker: "Woman",
        text: `Will there be food at the ${eventName(topic)}?`,
      },
      {
        speaker: "Man",
        text: `The café will serve vegetarian dishes all day. If you have an allergy, please speak to a member of staff before ordering.`,
      },
    ],
    question: mcqThree(
      "l-p1-q7",
      7,
      "What should people with allergies do?",
      "Speak to a member of staff",
      ["Avoid all food at the event", "Order online in advance"],
      "The man asks anyone with an allergy to speak to staff before ordering."
    ),
  };
}

function scenarioLost(
  topic: CollectionTopic,
  number: number
): { cues: ListeningCue[]; question: ChoiceQuestion } {
  return {
    cues: [
      {
        speaker: "Announcement",
        text: `A blue scarf has been found in the lecture theatre. Please collect it from the information desk and bring some photo ID.`,
      },
    ],
    question: mcqThree(
      "l-p1-q8",
      8,
      "Where should the scarf be collected?",
      "The information desk",
      ["The lecture theatre", "The box office"],
      "The announcement says to collect the scarf from the information desk."
    ),
  };
}

function scenarioParking(
  topic: CollectionTopic,
  number: number
): { cues: ListeningCue[]; question: ChoiceQuestion } {
  return {
    cues: [
      {
        speaker: "Announcement",
        text: `The main car park at ${venueFor(number)} is full. Visitors should use the station car park, which is a five-minute walk from the entrance.`,
      },
    ],
    question: mcqThree(
      "l-p1-q9",
      9,
      "Where should visitors park?",
      "The station car park",
      ["The main car park", "The town hall garage"],
      "The announcement directs visitors to the station car park."
    ),
  };
}

function scenarioBikes(
  topic: CollectionTopic,
  number: number
): { cues: ListeningCue[]; question: ChoiceQuestion } {
  return {
    cues: [
      {
        speaker: "Woman",
        text: "Do I need to book a bike for the guided ride?",
      },
      {
        speaker: "Man",
        text: "No booking is needed, and helmets and locks are included. Just bring your own water bottle.",
      },
    ],
    question: mcqThree(
      "l-p1-q10",
      10,
      "What is included in the bike hire?",
      "A helmet and a lock",
      ["A water bottle", "A packed lunch"],
      "The man says helmets and locks are included."
    ),
  };
}

function buildListeningPart1(topic: CollectionTopic): {
  part: ListeningPart;
  cues: ListeningCue[];
} {
  const builders = [
    scenarioRegistration,
    scenarioBriefing,
    scenarioWorkshop,
    scenarioTravel,
    scenarioBring,
    scenarioRoomChange,
    scenarioFood,
    scenarioLost,
    scenarioParking,
    scenarioBikes,
  ];
  const selected = rotate(builders, topic.number).slice(0, 8);
  const cues: ListeningCue[] = [];
  const questions: ChoiceQuestion[] = [];
  selected.forEach((builder, index) => {
    const scenario = builder(topic, topic.number + index);
    cues.push(...scenario.cues);
    const question = scenario.question;
    questions.push({
      ...question,
      id: `l-p1-q${index + 1}`,
      number: index + 1,
    });
  });
  return {
    cues,
    part: {
      id: "listening-part-1",
      partNumber: 1,
      title: "Part 1: Short Dialogues & Monologues",
      cefrRange: "B1–B2",
      instructions:
        "You will hear eight short recordings. For Questions 1–8, choose the best answer, A, B or C.",
      questions,
    },
  };
}

function buildListeningPart2(topic: CollectionTopic): {
  part: ListeningPart;
  cues: ListeningCue[];
} {
  const month = monthFor(topic.number);
  const day = dayFor(topic.number);
  const weekday = WEEKDAYS[(topic.number + 1) % 5];
  const size = SIZES[topic.number % SIZES.length];
  const duty = ["information", "welcome", "refreshment", "workshop"][
    topic.number % 4
  ];
  const item = ["water bottle", "notebook", "reusable cup", "small torch"][
    topic.number % 4
  ];
  const venue = venueFor(topic.number);
  const cues: ListeningCue[] = [
    {
      speaker: "Caller",
      text: `Hello, I'd like to volunteer at the ${eventName(topic)}. Could you tell me the dates?`,
    },
    {
      speaker: "Coordinator",
      text: `Of course. It runs from Friday ${day} to Sunday ${day + 2} ${month}.`,
    },
    {
      speaker: "Caller",
      text: "Where should I meet on the first day?",
    },
    {
      speaker: "Coordinator",
      text: `At ${venue} — please use the side entrance, not the main door.`,
    },
    {
      speaker: "Caller",
      text: "Is there any training?",
    },
    {
      speaker: "Coordinator",
      text: `Yes, on ${weekday} evening at 7 p.m. in the community room.`,
    },
    {
      speaker: "Caller",
      text: "What size T-shirt should I choose?",
    },
    {
      speaker: "Coordinator",
      text: `I've put you down for a ${size}. And you'll be helping at the ${duty} desk, so please bring ${
        item === "water bottle" ? "a reusable water bottle" : `a ${item}`
      }.`,
    },
  ];
  const segments: GapSegment[] = [
    textSegment(
      `${eventName(topic)} — Volunteer Notes\n\nFestival dates: Friday ${day} – Sunday ${
        day + 2
      } `
    ),
    gapSegment("l-p2-g9", 9, [month.toLowerCase()]),
    textSegment(`\nFirst-day meeting point: ${venue.split(" ")[0]} `),
    gapSegment("l-p2-g10", 10, [venue.split(" ").slice(1).join(" ").toLowerCase()]),
    textSegment(`\nTraining session: `),
    gapSegment("l-p2-g11", 11, [weekday.toLowerCase()]),
    textSegment(` evening, 7 p.m.\nT-shirt size: `),
    gapSegment("l-p2-g12", 12, [size]),
    textSegment(`\nMain duty: helping at the `),
    gapSegment("l-p2-g13", 13, [duty, `${duty} desk`]),
    textSegment(
      ` desk\nPlease bring: ${item === "water bottle" ? "a reusable " : "a "}`
    ),
    gapSegment("l-p2-g14", 14, [item]),
  ];
  return {
    cues,
    part: {
      id: "listening-part-2",
      partNumber: 2,
      title: "Part 2: Note & Form Completion",
      cefrRange: "B1–B2",
      instructions:
        "You will hear a telephone conversation about volunteering. Complete the notes for Questions 9–14 with ONE word or a short phrase.",
      gapSegments: segments,
    },
  };
}

function buildListeningPart3(topic: CollectionTopic): {
  part: ListeningPart;
  cues: ListeningCue[];
} {
  const statements = [
    {
      key: "A",
      text: "It saves money as well as helping the environment.",
    },
    {
      key: "B",
      text: "It works best when local organisations cooperate.",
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
      text: "It has changed the speaker's daily habits.",
    },
    {
      key: "F",
      text: "It needs clearer public information to become widespread.",
    },
  ];
  const speakers = [
    {
      key: "E",
      cue: {
        speaker: "Speaker 1",
        text: `I used to ignore ${titleLower(topic)} completely. Now I check what I can reuse before I buy anything, and I plan my week differently. It has changed my daily habits more than I expected.`,
      },
    },
    {
      key: "C",
      cue: {
        speaker: "Speaker 2",
        text: `At my daughter's school, the children grew plants and measured how much water they saved. They came home and taught us. I think that kind of learning at school is the most effective way to change behaviour.`,
      },
    },
    {
      key: "D",
      cue: {
        speaker: "Speaker 3",
        text: `In our village, everyone knows everyone, so sharing tools and lifts was easy. When my cousin tried the same idea in a large city, people were too busy to organise it. Small communities have a real advantage.`,
      },
    },
    {
      key: "F",
      cue: {
        speaker: "Speaker 4",
        text: `The idea is good, but most people still don't know where to start. We need simple labels, a clear website and a short guide. Without better public information, it will stay a hobby for people who already understand it.`,
      },
    },
  ];
  const rotatedSpeakers = rotate(speakers, topic.number);
  const questions = rotatedSpeakers.map((speaker, index) => ({
    id: `l-p3-q${15 + index}`,
    number: 15 + index,
    prompt: `Speaker ${index + 1}`,
    correctKey: speaker.key,
    questionType: "matching" as const,
    explanation: `Speaker ${index + 1} expresses the opinion summarised by statement ${speaker.key}.`,
  }));
  const { options } = withShuffledKeys(statements, [], topic.number);
  // Keep speaker statements stable while rotating the option letters.
  const keyMap = new Map(statements.map((statement) => [statement.key, statement.key]));
  options.forEach((option) => keyMap.set(option.key, option.key));
  return {
    cues: rotatedSpeakers.map((speaker, index) => ({
      ...speaker.cue,
      speaker: `Speaker ${index + 1}`,
    })),
    part: {
      id: "listening-part-3",
      partNumber: 3,
      title: "Part 3: Matching Speakers",
      cefrRange: "B2",
      instructions:
        "You will hear four speakers talking about the theme. Match each speaker (Questions 15–18) with the statement that best summarises their opinion. There are two extra statements.",
      matchingLabel: "Statements A–F",
      matchingOptions: statements,
      questions,
    },
  };
}

function buildListeningPart4(topic: CollectionTopic): {
  part: ListeningPart;
  cues: ListeningCue[];
} {
  const cues: ListeningCue[] = [
    {
      speaker: "Guide",
      text: `Welcome to ${venueFor(topic.number)}. Let me explain the layout. The café is in area B, to the left of reception. The children's play area is in the courtyard behind reception, area D. The quiet study room is upstairs on the west side, next to the lift, in area C. The sports hall occupies the east wing, area A. Finally, the rooftop garden is above the café, area E.`,
    },
  ];
  const facilities = [
    {
      prompt: "Where is the café located?",
      correctKey: "B",
      explanation: "The guide says the café is to the left of reception, in area B.",
    },
    {
      prompt: "Where is the children's play area?",
      correctKey: "D",
      explanation: "The play area is in the courtyard behind reception, area D.",
    },
    {
      prompt: "Where is the quiet study room?",
      correctKey: "C",
      explanation: "The study room is upstairs on the west side, next to the lift, area C.",
    },
    {
      prompt: "Where is the sports hall?",
      correctKey: "A",
      explanation: "The sports hall occupies the east wing, area A.",
    },
    {
      prompt: "Where is the rooftop garden?",
      correctKey: "E",
      explanation: "The rooftop garden is above the café, area E.",
    },
  ];
  const rotated = rotate(facilities, topic.number);
  const questions = rotated.map((facility, index) => ({
    id: `l-p4-q${19 + index}`,
    number: 19 + index,
    prompt: facility.prompt,
    options: ["A", "B", "C", "D", "E"].map((key) => ({
      key,
      text: `Area ${key}`,
    })),
    correctKey: facility.correctKey,
    questionType: "mcq" as const,
    explanation: facility.explanation,
  }));
  return {
    cues,
    part: {
      id: "listening-part-4",
      partNumber: 4,
      title: "Part 4: Map & Plan Labelling",
      cefrRange: "B2",
      instructions:
        "You will hear a guide describing a community centre. For Questions 19–23, choose the correct area (A–E) on the plan for each facility.",
      visualSrc: "/images/listening-community-centre.svg",
      visualAlt:
        "Site plan of a community centre with five lettered areas, a main entrance, reception, stairs, lift and rooftop terrace.",
      visualCaption: "Community centre site plan — not to scale",
      questions,
    },
  };
}

function buildListeningPart5(topic: CollectionTopic): {
  part: ListeningPart;
  cues: ListeningCue[];
} {
  const expert = ["Dr Patel", "Dr Moreno", "Dr Okafor", "Dr Lindqvist", "Dr Haddad"][
    topic.number % 5
  ];
  const cues: ListeningCue[] = [
    {
      speaker: "Interviewer",
      text: `Welcome, ${expert}. Your report says ${titleLower(topic)} is growing quickly. What has surprised you most?`,
    },
    {
      speaker: expert,
      text: `What's surprising is how quickly local people adapt. The biggest benefit is that it can ${topic.benefit}. But there are limits, especially ${topic.challenge}. Cities must plan carefully when demand grows.`,
    },
    {
      speaker: "Student",
      text: `I'm studying ${titleLower(topic)}. For my project I looked at ${topic.setting}. The hardest part was finding enough volunteers to collect data. Next month I'll present the findings to the local council.`,
    },
    {
      speaker: "Placement student",
      text: `I've been on a placement with a design studio. I've learned a lot, but I still spend too long on small details. My manager suggested using a timer. In September, they've asked me to return for a paid internship.`,
    },
  ];
  const questions: ChoiceQuestion[] = [
    mcqThree(
      "l-p5-q24",
      24,
      `According to ${expert}, what has been most surprising?`,
      "How quickly local people adapt",
      ["How much money the project costs", "How few people are interested"],
      `${expert} says the speed of local adaptation is surprising.`
    ),
    mcqThree(
      "l-p5-q25",
      25,
      "What must cities plan carefully?",
      "Managing growing demand",
      ["Closing local businesses", "Reducing public transport"],
      `${expert} warns that cities must plan for growing demand.`
    ),
    mcqThree(
      "l-p5-q26",
      26,
      "What was difficult for the student's project?",
      "Finding enough volunteers",
      ["Writing the final report", "Booking a meeting room"],
      "The student says finding enough volunteers was the hardest part."
    ),
    mcqThree(
      "l-p5-q27",
      27,
      "What will the student do next month?",
      "Present the findings to the council",
      ["Start a new business", "Change to another course"],
      "The student will present the findings to the local council."
    ),
    mcqThree(
      "l-p5-q28",
      28,
      "What has the placement student found difficult?",
      "Managing time",
      ["Presenting ideas to clients", "Understanding the software"],
      "The student spends too long on small details and is learning to manage time."
    ),
    mcqThree(
      "l-p5-q29",
      29,
      "What will the placement student do in September?",
      "Start a paid internship",
      ["Return to university", "Apply for another studio"],
      "The studio has asked the student to return for a paid internship."
    ),
  ];
  return {
    cues,
    part: {
      id: "listening-part-5",
      partNumber: 5,
      title: "Part 5: Multiple Choice — Three Extracts",
      cefrRange: "B2–C1",
      instructions:
        "You will hear three longer extracts. For Questions 24–29, choose the best answer, A, B or C.",
      questions,
    },
  };
}

function buildListeningPart6(topic: CollectionTopic): {
  part: ListeningPart;
  cues: ListeningCue[];
} {
  const variants = [
    ["benefits", "pressure", "consult", "data", "commitment", "normal"],
    ["advantages", "strain", "involve", "evidence", "cooperation", "standard"],
    ["gains", "demands", "engage", "results", "responsibility", "familiar"],
  ];
  const words = variants[(topic.number - 1) % variants.length];
  const cues: ListeningCue[] = [
    {
      speaker: "Lecturer",
      text: `Good morning. Today I want to examine ${titleLower(topic)} and why it has become a topic of public interest. The main ${words[0]} are practical: it can ${topic.benefit}. That is why many local groups are experimenting with it. However, rapid growth can put ${words[1]} on volunteers and public services. The most successful projects respond by trying to ${words[2]} residents and local organisations. They also collect reliable ${words[3]}, because without evidence it is difficult to know whether a project is working. ${topic.example} This demonstrates that local ${words[4]} matters as much as money. In the long term, I expect the idea to become ${words[5]} in many communities, but only if expectations remain realistic.`,
    },
  ];
  const segments: GapSegment[] = [
    textSegment(
      `The lecture says that ${titleLower(topic)} has practical `
    ),
    gapSegment("l-p6-g30", 30, [words[0]]),
    textSegment(
      `, but rapid growth can place `
    ),
    gapSegment("l-p6-g31", 31, [words[1]]),
    textSegment(
      ` on volunteers and public services. Organisers should `
    ),
    gapSegment("l-p6-g32", 32, [words[2]]),
    textSegment(
      ` residents and collect reliable `
    ),
    gapSegment("l-p6-g33", 33, [words[3]]),
    textSegment(
      ` about what works. The example shows that local `
    ),
    gapSegment("l-p6-g34", 34, [words[4]]),
    textSegment(
      ` matters. In future, the approach could become `
    ),
    gapSegment("l-p6-g35", 35, [words[5]]),
    textSegment(" in many communities."),
  ];
  return {
    cues,
    part: {
      id: "listening-part-6",
      partNumber: 6,
      title: "Part 6: Lecture Summary Completion",
      cefrRange: "B2–C1",
      instructions:
        "You will hear a short lecture. Complete the summary for Questions 30–35 with ONE word or a short phrase.",
      gapSegments: segments,
    },
  };
}

function buildListening(topic: CollectionTopic) {
  const p1 = buildListeningPart1(topic);
  const p2 = buildListeningPart2(topic);
  const p3 = buildListeningPart3(topic);
  const p4 = buildListeningPart4(topic);
  const p5 = buildListeningPart5(topic);
  const p6 = buildListeningPart6(topic);
  const parts = [p1.part, p2.part, p3.part, p4.part, p5.part, p6.part];
  const script = [...p1.cues, ...p2.cues, ...p3.cues, ...p4.cues, ...p5.cues, ...p6.cues];
  const estimatedSeconds = estimateListeningSeconds(script);
  return {
    parts,
    script,
    totalQuestions: listeningTotal(parts),
    estimatedSeconds,
  };
}

export function estimateListeningSeconds(script: ListeningCue[]): number {
  const seconds = script.reduce((total, cue) => {
    const words = cue.text.trim().split(/\s+/).filter(Boolean).length;
    const spoken = (words / 140) * 60;
    return total + spoken + 1.2 + (cue.pauseAfterMs ?? 0) / 1000;
  }, 0);
  return Math.max(60, Math.ceil(seconds * 1.08));
}

// ---------------------------------------------------------------------------
// Writing and Speaking
// ---------------------------------------------------------------------------

function buildWriting(topic: CollectionTopic): WritingTaskSpec[] {
  const venue = venueFor(topic.number);
  const date = eventDate(topic);
  const event = eventName(topic);
  const announcement = `Announcement: “${event} — ${date}. Meet at ${venue}. Gloves, bags and refreshments are provided. Families and volunteers of all ages are welcome.”`;
  return [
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
      promptSubject: `Subject: ${event} this weekend!`,
      promptBody: [
        `Theme: ${topic.title}. ${announcement}`,
        `Write a short informal email to your friend Sam. Invite Sam to join you, say why you are taking part, and ask if Sam can help for an hour.`,
      ],
      requirements: [
        "Use a friendly, informal tone for a close friend.",
        "React to the same event announcement as Task 1.2.",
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
      senderOrContext: "To: Event Coordinator, Local Community Trust",
      promptSubject: `Subject: ${event} — questions and suggestions`,
      promptBody: [
        `Theme: ${topic.title}. ${announcement}`,
        "Write a formal email to the organiser. Confirm your arrival time, ask about equipment, safety arrangements and parking, and make one sensible suggestion for involving more local families.",
      ],
      requirements: [
        `Use the same ${topic.title} event theme as Task 1.1.`,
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
      promptSubject: `Topic: ${topic.title}`,
      promptBody: [
        `Some people argue that ${titleLower(topic)} can ${topic.benefit}. Others warn that it may ${topic.challenge}.`,
        "Discuss both viewpoints and give your own reasoned conclusion.",
      ],
      requirements: [
        "Structure with a clear introduction, balanced body paragraphs, and conclusion.",
        "Use cohesive linking devices and precise academic vocabulary.",
        "Write 180–200+ words, supporting your opinion with reasons and examples.",
      ],
    },
  ];
}

function buildSpeaking(topic: CollectionTopic): SpeakingPartSpec[] {
  return [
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
          promptText: `Tell me about a place near you where people can learn about ${topic.category}. What is it like?`,
          prepSeconds: 5,
          speakSeconds: 30,
        },
        {
          id: "sp-1-1b",
          label: "Question 1.2",
          promptText:
            "How do you usually find out about events in your community, and why do you use that method?",
          prepSeconds: 5,
          speakSeconds: 30,
        },
        {
          id: "sp-1-1c",
          label: "Question 1.3",
          promptText: `What kind of activities connected with ${titleLower(topic)} would you like to try, and why?`,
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
          label: "Visual A · Everyday travel and public space",
        },
        {
          src: "/images/speaking-community.svg",
          alt: "A four-panel picture set showing volunteers gardening, a street market, children reading in a library and people repairing bicycles.",
          label: "Visual B · Community spaces and shared activities",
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
          promptText: `What are the advantages and disadvantages of the activities shown, especially in relation to ${topic.category}?`,
          prepSeconds: 10,
          speakSeconds: 45,
        },
        {
          id: "sp-1-2c",
          label: "Question 1.2.3",
          promptText:
            "Which situation would you prefer for your own community, and why?",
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
          label: "Picture set · Community projects",
        },
      ],
      questions: [
        {
          id: "sp-2",
          label: "Cue Card",
          promptText: `Describe a project connected with ${titleLower(topic)} that you would like to see in your area.`,
          cuePoints: [
            "What the project would involve and where it would take place",
            "Who would organise it and who would take part",
            "Why it would be important for local people",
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
        statement: topic.debate,
        pros: [
          `One benefit is that it can ${topic.benefit}.`,
          "It gives local people a practical way to get involved.",
          `In the long term, it may ${topic.future}.`,
        ],
        cons: [
          `One concern is ${topic.challenge}.`,
          "It may require public money and careful regulation.",
          "Some people may be excluded if the scheme is not well planned.",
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
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

const BASE_COLLECTION_ONE: ExamCollection = {
  id: collectionIdForNumber(1),
  number: 1,
  title: "Urban Beekeeping",
  theme: "environment",
  cefrRange: "B1–C1",
  description:
    "The original full-length paper, built around city life, sustainable transport, community action and the return of Europe's night trains.",
  reading: {
    parts: READING_PARTS,
    totalQuestions: readingTotal(READING_PARTS),
  },
  listening: {
    parts: LISTENING_PARTS,
    script: LISTENING_SCRIPT,
    audioFile: "/audio/cefr-listening-paper.mp3",
    audioPlays: 2,
    totalQuestions: listeningTotal(LISTENING_PARTS),
    estimatedSeconds: 567.5,
  },
  writing: WRITING_TASKS,
  speaking: SPEAKING_PARTS,
};

const cache = new Map<string, ExamCollection>();

export const COLLECTION_SUMMARIES = COLLECTION_TOPICS.map((topic) => ({
  id: collectionIdForNumber(topic.number),
  number: topic.number,
  title: topic.title,
  theme: topic.category,
  cefrRange: "B1–C1",
  description: `A complete four-skill paper exploring ${topic.title.toLowerCase()} in ${topic.setting}.`,
}));

export function getCollectionByNumber(number: number): ExamCollection | null {
  if (!Number.isInteger(number) || number < 1 || number > COLLECTION_TOPICS.length) {
    return null;
  }
  if (number === 1) return BASE_COLLECTION_ONE;
  const id = collectionIdForNumber(number);
  const cached = cache.get(id);
  if (cached) return cached;
  const topic = COLLECTION_TOPICS[number - 1];
  if (!topic) return null;
  const collection: ExamCollection = {
    id,
    number,
    title: topic.title,
    theme: topic.category,
    cefrRange: "B1–C1",
    description: `A complete four-skill paper exploring ${topic.title.toLowerCase()} in ${topic.setting}.`,
    reading: buildReading(topic),
    listening: {
      ...buildListening(topic),
      audioPlays: 2,
    },
    writing: buildWriting(topic),
    speaking: buildSpeaking(topic),
  };
  cache.set(id, collection);
  return collection;
}

export function getCollectionById(id: string): ExamCollection | null {
  const match = /^collection-(\d{3})$/.exec(id);
  if (!match) return null;
  return getCollectionByNumber(Number(match[1]));
}

export function getDefaultCollectionId(): string {
  return collectionIdForNumber(1);
}

export function getCollectionSummary(id: string) {
  return COLLECTION_SUMMARIES.find((summary) => summary.id === id) ?? null;
}

export function emptyScoreMap(): ModuleScoreMap {
  return {};
}
