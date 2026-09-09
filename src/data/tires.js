// Published fitment data, not a proprietary Michelin force-and-moment model.
export const roadTire = Object.freeze({
  id: "pilot-sport-4-235-45-r18",
  brand: "MICHELIN",
  model: "PILOT SPORT 4",
  designation: "235/45 R18 98Y XL",
  widthMm: 235,
  aspectRatio: 45,
  rimInches: 18,
  loadIndex: 98,
  ratedLoadKg: 750,
  speedSymbol: "Y",
  source:
    "https://middle-east.michelin.com/en/auto/browse-tyres/by-dimension/235/45/18/98/Y",
  loadSource:
    "https://www.michelin.ca/en/auto/learn/tire-buying-guide/change-size-spec",
});

export const vehicleGeometry = Object.freeze({
  lengthM: 4.65,
  lengthUnits: 5.3,
  unitsPerMeter: 5.3 / 4.65,
  frontX: -1.64,
  rearX: 1.64,
  trackZ: 0.97,
});
