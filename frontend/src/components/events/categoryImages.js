const CONCERT_IMG = "https://images.pexels.com/photos/13230484/pexels-photo-13230484.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const CONCERT_IMG_2 = "https://images.pexels.com/photos/167605/pexels-photo-167605.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const FESTIVAL_IMG = "https://images.pexels.com/photos/7513442/pexels-photo-7513442.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const FESTIVAL_IMG_2 = "https://images.pexels.com/photos/30247038/pexels-photo-30247038.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const THEATRE_IMG = "https://images.pexels.com/photos/6899928/pexels-photo-6899928.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const THEATRE_IMG_2 = "https://images.pexels.com/photos/4250534/pexels-photo-4250534.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const CLUB_IMG = "https://images.pexels.com/photos/9005458/pexels-photo-9005458.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const CLUB_IMG_2 = "https://images.pexels.com/photos/5423398/pexels-photo-5423398.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const ART_IMG = "https://images.pexels.com/photos/2559741/pexels-photo-2559741.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const ART_IMG_2 = "https://images.pexels.com/photos/7976430/pexels-photo-7976430.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const COMEDY_IMG = "https://images.pexels.com/photos/1840320/pexels-photo-1840320.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const FOOD_IMG = "https://images.pexels.com/photos/8775399/pexels-photo-8775399.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const FOOD_IMG_2 = "https://images.pexels.com/photos/8775197/pexels-photo-8775197.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const BUSINESS_IMG = "https://images.pexels.com/photos/20733081/pexels-photo-20733081.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const BUSINESS_IMG_2 = "https://images.pexels.com/photos/35064539/pexels-photo-35064539.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const WORKSHOP_IMG = "https://images.pexels.com/photos/18999469/pexels-photo-18999469.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const WORKSHOP_IMG_2 = "https://images.pexels.com/photos/15141483/pexels-photo-15141483.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const WELLNESS_IMG = "https://images.pexels.com/photos/8436684/pexels-photo-8436684.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const WELLNESS_IMG_2 = "https://images.pexels.com/photos/5992856/pexels-photo-5992856.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const DEFAULT_IMG = "https://images.pexels.com/photos/20993079/pexels-photo-20993079.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";
const DEFAULT_IMG_2 = "https://images.pexels.com/photos/5193526/pexels-photo-5193526.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";

function hashString(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

const CATEGORY_IMAGES = {
  concert: [CONCERT_IMG, CONCERT_IMG_2],
  music: [CONCERT_IMG, CONCERT_IMG_2],
  festival: [FESTIVAL_IMG, FESTIVAL_IMG_2],
  theatre: [THEATRE_IMG, THEATRE_IMG_2],
  theater: [THEATRE_IMG, THEATRE_IMG_2],
  drama: [THEATRE_IMG, THEATRE_IMG_2],
  club: [CLUB_IMG, CLUB_IMG_2],
  party: [CLUB_IMG, CLUB_IMG_2],
  art: [ART_IMG, ART_IMG_2],
  exhibition: [ART_IMG, ART_IMG_2],
  comedy: [COMEDY_IMG],
  food: [FOOD_IMG, FOOD_IMG_2],
  wine: [FOOD_IMG, FOOD_IMG_2],
  business: [BUSINESS_IMG, BUSINESS_IMG_2],
  conference: [BUSINESS_IMG, BUSINESS_IMG_2],
  workshop: [WORKSHOP_IMG, WORKSHOP_IMG_2],
  wellness: [WELLNESS_IMG, WELLNESS_IMG_2],
  yoga: [WELLNESS_IMG, WELLNESS_IMG_2],
  default: [DEFAULT_IMG, DEFAULT_IMG_2],
};

export function getCategoryImage(category, seed = "") {
  const key = (category || "").toLowerCase().trim();
  const options = CATEGORY_IMAGES[key] || CATEGORY_IMAGES.default;
  return options[hashString(key + seed) % options.length];
}
