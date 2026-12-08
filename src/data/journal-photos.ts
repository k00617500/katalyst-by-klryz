/**
 * Pictures for the journal magazine, by topic. They are freely licensed photos from Wikimedia Commons and each carries
 * its credit, which is printed on the page. A post's own images (added in the admin editor) always take their place.
 */

export interface JournalPhoto {
  src: string;
  credit?: string;
}

const commons = (path: string, author: string, licence: string): JournalPhoto => {
  const file = path.slice(path.lastIndexOf("/") + 1);
  return {
    src: `https://thumb.wikimedia.org/wikipedia/commons/thumb/${path}/1280px-${file}`,
    credit: `${author} · ${licence} · Wikimedia Commons`,
  };
};

const code = commons("e/ef/Programming_code.jpg", "Martin Vorel", "CC BY-SA 4.0");
const codeScreen = commons("7/7f/Code_on_computer_monitor_%28Unsplash%29.jpg", "Markus Spiske", "CC0");
const splicer = commons("0/0c/Splicing_fiber_optic_cables_in_a_communications_cabinet_in_a_power_facility_in_Queens._10-02-2019_%2848844065016%29.jpg", "MTA Capital Construction", "CC BY 2.0");
const splicing = commons("5/59/Splicing_of_the_fiber_optic_cables_for_a_system_for_a_power_substation_in_Queens._%2849363966412%29.jpg", "MTA Capital Construction", "CC BY 2.0");
const racks = commons("e/eb/Racks_Amravati_Data_Center.jpg", "PiDatacenters", "CC BY-SA 4.0");
const blades = commons("b/bf/Wikimedia_Foundation_Servers-8055_15.jpg", "Victorgrigas", "CC BY-SA 3.0");
const cables = commons("e/e3/Network_cables_and_switch.jpg", "ProjectManhattan", "CC BY-SA 3.0");
const cebuPark = commons("d/d6/Cebu_IT_Park_top_view_Padrigas_%28Lahug%2C_Cebu_City%3B_01-09-2024%29.jpg", "Patrickroque01", "CC BY-SA 4.0");
const cebuSkyline = commons("1/1e/Cebu_Business_Park_and_IT_Park_skyline%2C_Kamputhaw_%28Cebu_City%3B_09-07-2022%29.jpg", "Patrickroque01", "CC BY-SA 4.0");
const upCebu = commons("6/68/Facade_of_UP_Cebu_2.jpg", "Carlo Joseph Moskito", "CC BY-SA 4.0");
const upMarker = commons("b/bf/U.P._Cebu_Marker%2C_Jan_2024.jpg", "Ralff Nestor Nacor", "CC BY-SA 4.0");
const notebook = commons("d/d2/Writing_in_a_notebook_with_a_feather_pen_while_enjoying_coffee_at_a_desk_surrounded_by_flowers.jpg", "Shixart1985", "CC BY 2.0");
const desk = commons("d/de/Laptop_and_small_plant_on_a_desk_in_a_modern_workspace_during_daylight_hours.jpg", "Shixart1985", "CC BY 2.0");
const studio = commons("5/52/A_typical_game_development_company_in_India.jpg", "Red Apple Learning", "CC BY-SA 4.0");
const prototype = commons("6/67/Paper_prototype_of_website_user_interface%2C_2015-04-16.jpg", "Sage Ross", "CC BY-SA 4.0");
const stickies = commons("e/e5/2018WDSprint_paper.jpg", "Jan Dittrich (WMDE)", "CC BY-SA 4.0");
const uiSketch = commons("e/ef/TechnicalWishlist_Workshop_Search_16-13_Munich_Paperproto-ViceVersaSpec.jpg", "Jan Dittrich (WMDE)", "CC BY-SA 4.0");
const whiteboard = commons("8/8f/Media_Viewer_Launch_Retrospective_Whiteboard_-_April_11_2014_03.jpg", "F. Florin & A. Arcos", "CC BY-SA 3.0");
const hacking = commons("6/67/Hackathon_2016_%28498%29.JPG", "Ariel Elinson", "CC BY-SA 4.0");
const team = commons("2/2b/Hackathon_2016_%28501%29.JPG", "Ariel Elinson", "CC BY-SA 4.0");

// the first picture of a set goes on the cover
const ai = [codeScreen, cebuSkyline, hacking, studio, code, upMarker, cebuPark];
const networks = [splicer, racks, cables, splicing, blades, cebuPark, upCebu];
const design = [prototype, stickies, uiSketch, whiteboard, desk, team];
const writing = [notebook, desk, hacking, whiteboard, prototype, code];

const BY_SLUG: Record<string, JournalPhoto[]> = {
  "ai-is-the-industrys-game-changer-and-we-saw-it-up-close": ai,
  "the-backbone-nobody-talks-about-government-academe-and-cebus-tech-future": networks,
  "designing-for-the-next-step": design,
  "welcome-to-the-journal": writing,
};

/** Pictures for a post: its own set, or the set that matches what its title is about. */
export function photosFor(slug: string, title: string): JournalPhoto[] {
  if (BY_SLUG[slug]) return BY_SLUG[slug];
  const text = `${slug} ${title}`.toLowerCase();
  if (/network|server|infra|fiber|cisco|backbone|hardware|security/.test(text)) return networks;
  if (/design|interface|\bux\b|\bui\b|product|prototype/.test(text)) return design;
  if (/\bai\b|code|software|develop|data|tech/.test(text)) return ai;
  return writing;
}
