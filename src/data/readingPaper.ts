import type { ReadingPart } from "../types/exam";

const TFNG_OPTIONS = [
  { key: "T", text: "True" },
  { key: "F", text: "False" },
  { key: "NG", text: "Not Given" },
];

export const READING_PARTS: ReadingPart[] = [
  {
    id: "reading-part-1",
    partNumber: 1,
    title: "Part 1: Gap-Fill Passage",
    cefrRange: "B1–B2",
    instructions:
      "Read the passage below and complete gaps 1–6. Write ONE word or a short phrase in each gap.",
    passageTitle: "The Rise of Urban Beekeeping",
    gapSegments: [
      {
        type: "text",
        content:
          "Over the past decade, beekeeping has become an unexpected feature of city life. Rooftops, community gardens and even office balconies now host small colonies, and local councils increasingly ",
      },
      {
        type: "gap",
        gapId: "r-p1-g1",
        number: 1,
        acceptedAnswers: ["encourage", "support"],
        hint: "verb",
      },
      {
        type: "text",
        content:
          " the practice. Supporters argue that urban hives help pollinate parks and allotments, while giving residents a closer ",
      },
      {
        type: "gap",
        gapId: "r-p1-g2",
        number: 2,
        acceptedAnswers: ["connection", "relationship", "contact"],
        hint: "noun",
      },
      {
        type: "text",
        content:
          " with nature. Critics, however, warn that too many hives can ",
      },
      {
        type: "gap",
        gapId: "r-p1-g3",
        number: 3,
        acceptedAnswers: ["put", "create", "place"],
        hint: "verb",
      },
      {
        type: "text",
        content:
          " pressure on wild bees competing for limited flowers. Successful projects therefore focus on planting a wide ",
      },
      {
        type: "gap",
        gapId: "r-p1-g4",
        number: 4,
        acceptedAnswers: ["variety", "range", "selection"],
        hint: "noun",
      },
      {
        type: "text",
        content:
          " of nectar-rich species before adding colonies. Beekeepers must also check local rules, because keeping bees in a densely populated area requires careful ",
      },
      {
        type: "gap",
        gapId: "r-p1-g5",
        number: 5,
        acceptedAnswers: [
          "consultation",
          "cooperation",
          "co-operation",
          "communication",
        ],
        hint: "noun",
      },
      {
        type: "text",
        content:
          " with neighbours. When these conditions are met, urban apiaries can produce honey, support biodiversity and offer a calming ",
      },
      {
        type: "gap",
        gapId: "r-p1-g6",
        number: 6,
        acceptedAnswers: ["escape", "break", "retreat"],
        hint: "noun",
      },
      {
        type: "text",
        content: " from the noise of city streets.",
      },
    ],
  },
  {
    id: "reading-part-2",
    partNumber: 2,
    title: "Part 2: Matching Notices",
    cefrRange: "B1–B2",
    instructions:
      "Read the eight notices (A–H) and answer Questions 7–14. Choose the notice that matches each statement. Each notice may be used once only.",
    matchingLabel: "Notices A–H",
    matchingOptions: [
      {
        key: "A",
        text: "Riverside Cinema — Student tickets are £5 on weekdays before 5 p.m. A valid student card must be shown at the box office.",
      },
      {
        key: "B",
        text: "Greenway Library — The Saturday writing workshop has moved to Room 2. Please bring your own laptop; desktop computers are not available.",
      },
      {
        key: "C",
        text: "City Museum — Entry is free on the first Sunday of every month. The special exhibition of Roman coins costs £8, including a guided tour.",
      },
      {
        key: "D",
        text: "Northside Gym — The swimming pool is closed for repairs until 15 May. The gym, sauna and exercise classes remain open as normal.",
      },
      {
        key: "E",
        text: "Community Kitchen — Volunteers are needed on Sunday mornings to prepare and serve lunch. Full training is provided; no experience is necessary.",
      },
      {
        key: "F",
        text: "Harbour Bike Hire — Hire any city bike after 4 p.m. for half price. Helmets, locks and lights are included in every rental.",
      },
      {
        key: "G",
        text: "Westfield Theatre — Tonight's performance will begin thirty minutes later than advertised because of traffic delays. All tickets remain valid.",
      },
      {
        key: "H",
        text: "Central Post Office — Parcel collection has moved to the rear entrance while the front desk is refurbished. Please bring photographic ID.",
      },
    ],
    questions: [
      {
        id: "r-p2-q7",
        number: 7,
        prompt: "You can pay less if you hire something later in the day.",
        correctKey: "F",
        questionType: "matching",
        explanation:
          "Notice F offers half-price bicycle hire after 4 p.m.",
      },
      {
        id: "r-p2-q8",
        number: 8,
        prompt: "You must show identification before collecting something.",
        correctKey: "H",
        questionType: "matching",
        explanation:
          "Notice H asks customers to bring photographic ID to collect parcels.",
      },
      {
        id: "r-p2-q9",
        number: 9,
        prompt: "An event will start later than originally planned.",
        correctKey: "G",
        questionType: "matching",
        explanation:
          "Notice G says the performance begins thirty minutes later than advertised.",
      },
      {
        id: "r-p2-q10",
        number: 10,
        prompt: "You can join an activity but should take your own equipment.",
        correctKey: "B",
        questionType: "matching",
        explanation:
          "Notice B asks workshop participants to bring their own laptop.",
      },
      {
        id: "r-p2-q11",
        number: 11,
        prompt: "Admission is free at a particular time.",
        correctKey: "C",
        questionType: "matching",
        explanation:
          "Notice C says museum entry is free on the first Sunday of the month.",
      },
      {
        id: "r-p2-q12",
        number: 12,
        prompt: "Help is wanted with preparing food.",
        correctKey: "E",
        questionType: "matching",
        explanation:
          "Notice E asks volunteers to prepare and serve lunch at the Community Kitchen.",
      },
      {
        id: "r-p2-q13",
        number: 13,
        prompt: "One facility is unavailable, but other services continue.",
        correctKey: "D",
        questionType: "matching",
        explanation:
          "Notice D says the pool is closed while the gym, sauna and classes remain open.",
      },
      {
        id: "r-p2-q14",
        number: 14,
        prompt: "A discount is available on certain days.",
        correctKey: "A",
        questionType: "matching",
        explanation:
          "Notice A offers £5 student tickets on weekdays before 5 p.m.",
      },
    ],
  },
  {
    id: "reading-part-3",
    partNumber: 3,
    title: "Part 3: Matching Headings",
    cefrRange: "B2",
    instructions:
      "Read the passage about cooling cities and answer Questions 15–20. Choose the best heading for each paragraph (A–F). There are two extra headings.",
    matchingLabel: "Headings",
    matchingOptions: [
      {
        key: "i",
        text: "A growing problem for public health",
      },
      {
        key: "ii",
        text: "Learning from traditional building design",
      },
      {
        key: "iii",
        text: "The hidden cost of air conditioning",
      },
      {
        key: "iv",
        text: "Making streets work for shade",
      },
      {
        key: "v",
        text: "The role of water in urban cooling",
      },
      {
        key: "vi",
        text: "Changing behaviour at the hottest times",
      },
      {
        key: "vii",
        text: "Comparing cities in different climates",
      },
      {
        key: "viii",
        text: "Why trees alone are not enough",
      },
    ],
    passageTitle: "How Cities Can Stay Cool",
    passageParagraphs: [
      "A. Cities are heating up faster than the countryside around them. Concrete and asphalt absorb heat during the day and release it slowly at night, while tall buildings trap warm air in the streets below. As heatwaves become more frequent, the health effects are becoming harder to ignore. Older people, young children and outdoor workers are especially at risk, and hospitals report more admissions during prolonged periods of high temperature.",
      "B. One of the simplest solutions is to redesign the spaces between buildings. Wide, dark roads can be narrowed or repaved with lighter materials that reflect sunlight. Trees and climbing plants provide shade, while awnings and covered walkways protect pedestrians. Some cities have also created 'cool corridors' that connect parks, squares and public transport stops, allowing people to walk through the centre without spending long periods in direct sun.",
      "C. Water offers another powerful way to lower temperatures. Fountains, ponds and small streams cool the air as water evaporates, and the effect can extend well beyond the water itself. In Seville, a system of underground pipes carries cold water beneath streets and squares, while in Singapore, misting stations are placed along busy pedestrian routes. These measures are expensive to install, but they can make public spaces usable even on the hottest afternoons.",
      "D. Some of the most effective ideas are also very old. Buildings with thick walls, small windows and internal courtyards stay cooler than glass-fronted towers because they keep direct sunlight out and allow air to move naturally. Architects in southern Europe and the Middle East have used these techniques for centuries. Modern designers are now combining them with sensors and automatic shading, showing that tradition and technology do not have to be opposites.",
      "E. Air conditioning seems like an obvious answer, but it creates a difficult cycle. It cools one building while releasing heat into the street, and it uses large amounts of electricity, which can increase emissions. During a heatwave, demand for power may exceed supply, leading to blackouts that leave vulnerable people without cooling at all. For this reason, many planners treat air conditioning as a last resort rather than a first choice.",
      "F. City governments are also trying to change when people work and travel. Outdoor construction can begin earlier in the morning, public events can be moved to the evening, and schools may shorten lessons during extreme heat. Such changes do not alter the physical city, but they reduce the number of people exposed to dangerous temperatures. Combined with shade, water and better building design, they form part of a wider strategy for making cities safer in a warming climate.",
    ],
    questions: [
      {
        id: "r-p3-q15",
        number: 15,
        prompt: "Paragraph A",
        correctKey: "i",
        questionType: "matching",
        explanation:
          "Paragraph A focuses on rising urban temperatures and the health risks they create.",
      },
      {
        id: "r-p3-q16",
        number: 16,
        prompt: "Paragraph B",
        correctKey: "iv",
        questionType: "matching",
        explanation:
          "Paragraph B describes shade, lighter road surfaces and cool walking routes.",
      },
      {
        id: "r-p3-q17",
        number: 17,
        prompt: "Paragraph C",
        correctKey: "v",
        questionType: "matching",
        explanation:
          "Paragraph C explains how fountains, streams and underground water systems cool the air.",
      },
      {
        id: "r-p3-q18",
        number: 18,
        prompt: "Paragraph D",
        correctKey: "ii",
        questionType: "matching",
        explanation:
          "Paragraph D discusses old building techniques such as thick walls and courtyards.",
      },
      {
        id: "r-p3-q19",
        number: 19,
        prompt: "Paragraph E",
        correctKey: "iii",
        questionType: "matching",
        explanation:
          "Paragraph E explains the energy costs and heat-release problems of air conditioning.",
      },
      {
        id: "r-p3-q20",
        number: 20,
        prompt: "Paragraph F",
        correctKey: "vi",
        questionType: "matching",
        explanation:
          "Paragraph F describes changing work, travel and event times during hot weather.",
      },
    ],
  },
  {
    id: "reading-part-4",
    partNumber: 4,
    title: "Part 4: Long Text — Multiple Choice & True/False/Not Given",
    cefrRange: "B2–C1",
    instructions:
      "Read the article and answer Questions 21–29. Questions 21–25 are multiple choice. Questions 26–29 require True, False or Not Given.",
    passageTitle: "Why Europe's Night Trains Are Back on Track",
    passageParagraphs: [
      "For much of the twentieth century, the sleeper train was a familiar part of European travel. Passengers boarded in one city after dinner and woke up in another country the next morning. Then low-cost airlines arrived, offering short journeys at prices rail operators could not match. Night services were withdrawn one by one, and many people assumed the sleeper train had disappeared for good.",
      "In recent years, however, the picture has changed. Climate concerns have made rail travel more attractive, particularly among passengers who want to avoid short flights. A night train also turns travelling time into sleeping time: a journey that would otherwise consume a working day can be completed overnight. For tourists, the train itself becomes part of the holiday, while business travellers arrive in the city centre ready for a morning meeting.",
      "Yet reviving the network is not straightforward. Rolling stock is expensive, and many sleeper carriages are decades old. Cross-border services must satisfy different safety rules, signalling systems and employment laws, which makes timetables difficult to coordinate. Operators also pay track-access charges for every country they cross. These costs can make a route unprofitable even when its trains are full.",
      "Several governments have responded with subsidies, viewing night trains as part of the transition to lower-carbon transport. New carriages are gradually entering service, with private showers in some cabins and more secure compartments for solo travellers. The improvements come at a price: a private sleeper can cost considerably more than a budget flight, although a reclining seat remains a cheaper option.",
      "Passengers seem willing to pay when the experience is good. Families value the space and the absence of airport queues; older travellers appreciate not having to drive long distances; and some companies now encourage employees to take the train instead of flying. The main complaints are unreliable connections and a lack of information when services are delayed.",
      "Night trains are unlikely to replace every short-haul flight. They work best on longer routes where the journey takes between eight and fourteen hours, and where passengers can board in the evening and arrive at a reasonable hour. With sustained investment, better coordination and realistic expectations, however, they could become a normal part of a balanced transport network rather than a nostalgic exception.",
    ],
    questions: [
      {
        id: "r-p4-q21",
        number: 21,
        prompt: "Why did many sleeper services disappear in the early 2000s?",
        options: [
          { key: "A", text: "High-speed trains became too slow to operate." },
          { key: "B", text: "Low-cost airlines offered cheaper, faster journeys." },
          { key: "C", text: "Governments decided to ban overnight travel." },
          { key: "D", text: "Passengers no longer wanted private cabins." },
        ],
        correctKey: "B",
        questionType: "mcq",
        explanation:
          "The first paragraph says low-cost airlines offered short journeys at prices rail operators could not match.",
      },
      {
        id: "r-p4-q22",
        number: 22,
        prompt:
          "According to the second paragraph, one advantage of a night train is that passengers can",
        options: [
          { key: "A", text: "use travelling time to sleep." },
          { key: "B", text: "always pay less than a flight." },
          { key: "C", text: "visit more tourist attractions." },
          { key: "D", text: "avoid speaking to other travellers." },
        ],
        correctKey: "A",
        questionType: "mcq",
        explanation:
          "The passage says a night train turns travelling time into sleeping time.",
      },
      {
        id: "r-p4-q23",
        number: 23,
        prompt: "What difficulty do night-train operators face?",
        options: [
          { key: "A", text: "There are not enough passengers." },
          { key: "B", text: "Different countries have different rules." },
          { key: "C", text: "No one wants to build new carriages." },
          { key: "D", text: "Trains are not allowed to cross borders." },
        ],
        correctKey: "B",
        questionType: "mcq",
        explanation:
          "The third paragraph lists different safety rules, signalling systems and employment laws.",
      },
      {
        id: "r-p4-q24",
        number: 24,
        prompt: "What does the article say about the new sleeper carriages?",
        options: [
          { key: "A", text: "They are reserved for business travellers." },
          { key: "B", text: "They offer more privacy but cost more." },
          { key: "C", text: "They have replaced every older carriage." },
          { key: "D", text: "They are included in all rail passes." },
        ],
        correctKey: "B",
        questionType: "mcq",
        explanation:
          "The fourth paragraph mentions private showers and secure compartments, then says a private sleeper can cost considerably more.",
      },
      {
        id: "r-p4-q25",
        number: 25,
        prompt: "What is the author's overall conclusion?",
        options: [
          {
            key: "A",
            text: "Night trains will soon replace all short-haul flights.",
          },
          {
            key: "B",
            text: "Night trains are useful but need investment and realistic expectations.",
          },
          {
            key: "C",
            text: "Governments should stop subsidising night trains.",
          },
          {
            key: "D",
            text: "Night trains are only suitable for tourists.",
          },
        ],
        correctKey: "B",
        questionType: "mcq",
        explanation:
          "The final paragraph calls for sustained investment, better coordination and realistic expectations.",
      },
      {
        id: "r-p4-q26",
        number: 26,
        prompt:
          "Night trains have become more popular partly because of environmental concerns.",
        options: TFNG_OPTIONS,
        correctKey: "T",
        questionType: "tfng",
        explanation:
          "The second paragraph says climate concerns have made rail travel more attractive.",
      },
      {
        id: "r-p4-q27",
        number: 27,
        prompt:
          "The article states that all European night-train services make a profit.",
        options: TFNG_OPTIONS,
        correctKey: "F",
        questionType: "tfng",
        explanation:
          "The article says costs can make a route unprofitable even when trains are full, so the claim that all services make a profit is false.",
      },
      {
        id: "r-p4-q28",
        number: 28,
        prompt:
          "Some governments provide financial support for night-train routes.",
        options: TFNG_OPTIONS,
        correctKey: "T",
        questionType: "tfng",
        explanation:
          "The fourth paragraph says several governments have responded with subsidies.",
      },
      {
        id: "r-p4-q29",
        number: 29,
        prompt:
          "The author says night trains should be the only transport option for journeys under 500 kilometres.",
        options: TFNG_OPTIONS,
        correctKey: "NG",
        questionType: "tfng",
        explanation:
          "The article discusses routes of eight to fourteen hours but does not mention a 500-kilometre limit or say night trains should be the only option.",
      },
    ],
  },
  {
    id: "reading-part-5",
    partNumber: 5,
    title: "Part 5: Summary Completion",
    cefrRange: "B2–C1",
    instructions:
      "Complete the summary of the night-train article using words from the text. Write ONE word or a short phrase for each gap (30–35).",
    passageTitle: "Summary: The Future of Night Trains",
    gapSegments: [
      {
        type: "text",
        content:
          "Europe's sleeper trains disappeared as low-cost airlines offered faster, cheaper journeys, but they are now returning. One attraction is that passengers can ",
      },
      {
        type: "gap",
        gapId: "r-p5-g30",
        number: 30,
        acceptedAnswers: ["sleep"],
        hint: "verb",
      },
      {
        type: "text",
        content:
          " while they travel. Operators, however, face high costs and must deal with different ",
      },
      {
        type: "gap",
        gapId: "r-p5-g31",
        number: 31,
        acceptedAnswers: ["cross-border", "cross border", "border"],
        hint: "adjective",
      },
      {
        type: "text",
        content:
          " rules in each country. New carriages provide more ",
      },
      {
        type: "gap",
        gapId: "r-p5-g32",
        number: 32,
        acceptedAnswers: ["privacy", "comfort"],
        hint: "noun",
      },
      {
        type: "text",
        content:
          ", although tickets are often expensive. The author concludes that night trains are a ",
      },
      {
        type: "gap",
        gapId: "r-p5-g33",
        number: 33,
        acceptedAnswers: ["useful", "valuable", "normal"],
        hint: "adjective",
      },
      {
        type: "text",
        content:
          " part of a balanced network rather than a complete replacement for flying. They work best on longer routes and will need continued ",
      },
      {
        type: "gap",
        gapId: "r-p5-g34",
        number: 34,
        acceptedAnswers: ["investment", "funding", "subsidies"],
        hint: "noun",
      },
      {
        type: "text",
        content: " and better coordination. Above all, expectations must remain ",
      },
      {
        type: "gap",
        gapId: "r-p5-g35",
        number: 35,
        acceptedAnswers: ["realistic"],
        hint: "adjective",
      },
      {
        type: "text",
        content: ".",
      },
    ],
  },
];

export const READING_TOTAL_QUESTIONS = READING_PARTS.reduce(
  (total, part) =>
    total +
    (part.questions?.length ?? 0) +
    (part.gapSegments?.filter((segment) => segment.type === "gap").length ?? 0),
  0
);
