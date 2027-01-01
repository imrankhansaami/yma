import type { LocationBodyContent, LocationHeroContent } from "./types";

/**
 * The built-in hero and body copy a location page renders until its
 * `locationHero` / `locationBody` block holds saved copy.
 *
 * Kept here (rather than in the location page renderer) so the admin block
 * editor can show the exact same copy in its fields — the editor must always
 * display what the live page renders. Editing either function changes both
 * surfaces at once.
 */

/** Hero copy for a location page, used until a `locationHero` block exists. */
export function defaultHero(name: string): LocationHeroContent {
  return {
    title: `Your Go-To Bouncy Castle Hire in ${name}`,
    paragraphs: [
      `Bouncy castles, inflatable slides, and obstacle courses are the ultimate entertainment for any event, and YMA Bouncy Castles LTD is your trusted provider in ${name}. Whether it\u2019s a birthday party, a corporate gathering, a school fair, or a community festival, our inflatable castles, soft play areas, and themed designs deliver endless fun and excitement for all ages.`,
      `With safe, high-quality equipment like jumping castles, moon bounces, and inflatable water slides, YMA ensures every event runs smoothly. Our hassle-free service includes delivery, setup, and takedown, so you can focus on enjoying the celebration without worry. From small gardens to large outdoor spaces, we treat every venue professionally and carefully.`,
      `Looking to rent small bouncy castle units for a birthday or indoor party? Our online booking system makes it easy to find the perfect inflatable for your space. Use our live online booking system to check availability and secure your party inflatable rentals. Alternatively, reach out to us for prompt responses to your bouncy castle rental queries.`,
    ],
  };
}

/** Body copy for a location page, used until a `locationBody` block exists. */
export function defaultBody(name: string): LocationBodyContent {
  return {
    aboutTitle: `Bouncy Castle Hire in ${name} \u2013 YMA Bouncy Castle LTD`,
    aboutParagraphs: [
      `YMA Bouncy Castle LTD specializes in offering high-quality bouncy castle hire services across ${name}. We provide a wide variety of inflatables, including bouncy castles, slides, obstacle courses, and soft play setups suitable for all ages. Whether you're organizing a birthday party, a school fair, a corporate event, or a public festival, our inflatables bring an extra dose of excitement to your special occasion.`,
      `Our team is committed to providing hassle-free service, with a strong focus on safety, customer satisfaction, and competitive pricing. We help you make your event memorable by ensuring fun-filled experiences for both children and adults. From the initial booking to the final takedown, our reliable service and attention to detail guarantee an unforgettable experience for you and your guests.`,
    ],
    whyTitle: "Why Choose YMA Bouncy Castle LTD?",
    whyItems: [
      {
        title: `Trusted Experts in ${name}`,
        body: "Our team is professional and reliable. With years of experience, we guarantee clear communication and attention to detail. From booking to setup, we make sure everything runs smoothly.",
      },
      {
        title: "Safety First",
        body: "All our inflatables are PIPA-certified, regularly inspected, and cleaned after every use. We follow strict safety guidelines and provide secure anchoring, ensuring your event is safe.",
      },
      {
        title: "Wide Range & Affordable Pricing",
        body: "We offer a variety of themes and sizes for all ages and budgets. Whether it\u2019s a princess castle for kids or an obstacle course for a team-building event, we have something for everyone.",
      },
      {
        title: "Fast Local Delivery",
        body: `We serve ${name} and surrounding areas, including Rush Green, Becontree, and Heathway. We offer prompt, free delivery and setup, ensuring your event is hassle-free.`,
      },
      {
        title: "Last-Minute Bookings Available",
        body: "Need a bouncy castle last minute? We offer emergency event solutions, with same-day or next-day bookings depending on availability.",
      },
    ],
    servicesTitle: "Our Bouncy Castle & Inflatable Hire Services",
    servicesItems: [
      {
        title: "Children's & Adult Bouncy Castles",
        body: "We offer bouncy castles in various sizes and themes. Whether you're planning a backyard party or a small indoor celebration, you can rent small bouncy castle units perfect for limited spaces. Our adult bouncy castles are built to last, using reinforced materials for added durability.",
      },
      {
        title: "Themed Bouncy Castles",
        body: "Choose from a range of exciting themes like superheroes, princess castles, jungle adventures, and disco domes. Perfect for all ages, these inflatables add extra fun to your event.",
      },
      {
        title: "Inflatable Slides & Obstacle Courses",
        body: "For a more exciting experience, we have giant inflatable slides and obstacle courses. These are ideal for both kids and adults and bring interactive fun to your event.",
      },
      {
        title: "Soft Play & Ball Pits",
        body: "We provide soft play setups and ball pits for toddlers. These are designed to offer a safe and fun space for younger children to play.",
      },
      {
        title: "Garden Games & Fun Food",
        body: "Make your event even more enjoyable with interactive games and food options. We offer giant board games, Nerf shooting, penalty shootouts, and machines for popcorn and candy floss.",
      },
      {
        title: "Flexible Setup Options",
        body: "We can set up inflatables indoors or outdoors on grass, artificial turf, or hard surfaces, with safety mats for added protection. We ensure everything is securely installed for a worry-free event.",
      },
    ],
    safetyTitle: "Bouncy Castle Safety & Quality",
    safetyItems: [
      {
        title: "Safety Standards",
        body: "We adhere to the highest UK safety standards. All our inflatables are fully insured and PIPA safety tested.",
      },
      {
        title: "Professional Setup & Takedown",
        body: "Our team installs and secures each inflatable to prevent accidents, ensuring a safe environment for your guests.",
      },
      {
        title: "Risk Assessments & Guidelines",
        body: "We provide clear usage instructions and perform safety checks before each hire. We also offer guidance in case of bad weather or strong winds.",
      },
    ],
    occasionsTitle: "Perfect for Every Occasion",
    occasionsSubtitle: "Our Bouncy Castle Hire Service Is Perfect For:",
    occasionsItems: [
      "Birthday Parties \u2013 Create lasting memories with hours of fun.",
      "School Events & Fairs \u2013 Safe, engaging activities for kids at school fundraisers.",
      "Corporate Events \u2013 Add excitement to company parties and team-building events.",
      "Community & Charity Events \u2013 Great for local fundraisers and gatherings.",
      "Weddings & Family Gatherings \u2013 Keep the kids entertained while adults celebrate.",
      "Public Festivals & Carnivals \u2013 We cater to large-scale events and festivals.",
    ],
  };
}
