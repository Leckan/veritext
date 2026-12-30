export interface SampleDocument {
  id: string;
  title: string;
  category: string;
  expectedProfile: string;
  text: string;
}

export const SAMPLE_DOCUMENTS: SampleDocument[] = [
  {
    id: "hybrid-memo",
    title: "Q3 Supply Chain Automation Memo",
    category: "Mixed Authorship",
    expectedProfile: "Human opening & closing with AI-drafted middle sections",
    text: `Last Tuesday in Rotterdam, our dock supervisor Pieter pulled me aside after the morning shift change and pointed at two pallets of valves sitting in bay four. They had been cleared by customs forty-eight hours earlier, yet our ERP still showed them stuck in Antwerp. That single glitch cost the assembly line six hours of idle crew pay, and it is why we cannot wait until January to overhaul warehouse telemetry.

In today's rapidly evolving global logistics landscape, organizations must delve into innovative technological frameworks to maintain a competitive edge. By leveraging artificial intelligence and seamless cloud integration, enterprises can streamline operational workflows, foster cross-departmental transparency, and unlock unprecedented levels of efficiency. Furthermore, adopting a holistic approach to supply chain digitization plays a pivotal role in mitigating systemic vulnerabilities across international transit corridors.

Moreover, it is important to note that automated predictive analytics serves as a testament to modern operational excellence. Through the strategic deployment of interconnected sensor networks, decision-makers are empowered to navigate the complexities of real-time inventory management with remarkable precision. Consequently, businesses that embrace these multifaceted digital transformations are uniquely positioned to achieve sustainable long-term growth and resilience.

Here is what we are actually going to do before November 15: skip the six-month vendor RFP, wire handheld Zebra scanners directly into the staging API, and have Nadia's team run a two-week parallel audit on the Rotterdam and Gdansk docks. If misrouted pallets drop below 0.4% during the pilot, we roll the exact same script to Marseille in Q1. If not, we pull the plug and keep our capex intact.`,
  },
  {
    id: "ai-essay",
    title: "The Future of Urban Micro-Mobility",
    category: "Likely AI-Generated",
    expectedProfile: "Uniform cadence and classic synthetic phrasing",
    text: `In today's rapidly evolving urban landscape, micro-mobility solutions have emerged as a transformative force reshaping how citizens navigate metropolitan environments. Electric scooters, shared bicycles, and compact light-electric vehicles offer a compelling alternative to traditional automobile dependency, addressing both traffic congestion and escalating carbon emissions. As cities continue to expand, understanding the multifaceted implications of these transit innovations becomes of paramount importance.

Furthermore, the integration of micro-mobility infrastructure plays a pivotal role in fostering sustainable and equitable communities. By bridging the critical first-and-last-mile gap between residential neighborhoods and public transit hubs, shared mobility platforms democratize access to employment, education, and essential civic services. Moreover, data-driven fleet optimization enables municipal planners to allocate street space more effectively, creating safer and more vibrant pedestrian corridors.

However, navigating the complexities of widespread adoption requires a balanced and holistic regulatory framework. Policymakers must carefully weigh the benefits of rapid innovation against legitimate concerns regarding sidewalk clutter, rider safety, and battery lifecycle management. Establishing clear operational standards, investing in dedicated bike lanes, and promoting public-private collaboration are essential steps toward ensuring seamless integration into the broader transportation ecosystem.

In conclusion, urban micro-mobility represents a testament to the power of human-centered innovation in confronting twenty-first-century mobility challenges. Ultimately, by harnessing emerging technologies alongside thoughtful urban design, cities worldwide can cultivate cleaner, quieter, and more resilient transit networks that enhance quality of life for generations to come.`,
  },
  {
    id: "human-essay",
    title: "Notes from Rebuilding a 1978 Espresso Machine",
    category: "Likely Human-Written",
    expectedProfile: "Irregular human cadence, concrete detail, personal voice",
    text: `I bought the La Pavoni Europiccola off a retired machinist in Tacoma for ninety dollars because the sight glass was cracked and he swore the heating element had given up the ghost. He wasn't entirely right. When I pried off the baseplate with a dull butter knife—my real screwdrivers were still boxed up in the garage—the wiring smelled faintly of burnt toast, sure, but the copper coil still read 18 ohms on my cheap Harbor Freight multimeter.

Mineral scale was the real culprit. Thirty years of hard Pacific Northwest tap water had calcified inside the brass boiler until it looked like the roof of a limestone cave. I soaked the whole assembly overnight in citric acid mixed in a chipped soup pot. By morning, the kitchen smelled faintly citrusy and the bottom of the pot held half a cup of chalky turquoise grit.

Reassembling the grouphead took three evenings and one ruined silicone gasket that I pinched because I got impatient around 11 p.m. Lever machines do not forgive haste. You tighten the piston shaft a quarter-turn too far and the handle binds halfway down the stroke; leave it loose and boiling water hisses straight past the seals onto your knuckles.

The first real shot came out bitter and thin, barely any crema, tasting mostly like wet cardboard. The fourth one—finer grind, fifteen grams dosed into the tiny 49mm basket, pre-infusion held for eight slow seconds—poured like warm molasses. Nobody in their right mind spends four days fixing a fifty-year-old boiler to save five bucks on a latte, yet standing there listening to the pressurestat click off felt oddly peaceful.`,
  },
];
