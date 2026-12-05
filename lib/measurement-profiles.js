export function getMeasurementFields(productType, audience = "Unisex", measurementConfig = {}) {
  const isWomen = audience === "Women";
  const chestLabel = isWomen ? "Bust" : audience === "Unisex" ? "Chest / bust" : "Chest";
  const topFields = (lengthKey = "shirtLength", lengthLabel = "Shirt length") => [
    ["chest", chestLabel],
    ["waist", "Waist"],
    ["shoulder", "Shoulder width"],
    ["sleeve", "Sleeve length"],
    ["upperArm", "Upper arm"],
    ["wrist", "Wrist / cuff"],
    ["armhole", "Armhole"],
    [lengthKey, lengthLabel],
    ["neck", "Neck"],
  ];
  const bottomFields = [["waist", "Waist"], ["hip", "Hip"], ["thigh", "Thigh"], ["trouserLength", "Trouser length"], ["inseam", "Inside leg"], ["legOpening", "Leg opening"]];
  switch (productType) {
    case "SHIRTS": return topFields();
    case "JACKETS": return topFields("shirtLength", "Jacket length");
    case "TROUSERS": return bottomFields;
    case "SHORTS": return [["waist", "Waist"], ["hip", "Hip"], ["thigh", "Thigh"], ["trouserLength", "Shorts length"], ["legOpening", "Leg opening"]];
    case "SETS": return [...topFields("shirtLength", "Top length"), ...bottomFields.filter(([key]) => key !== "waist")];
    case "DRESSES": {
      return [
        ["chest", isWomen ? "Bust" : chestLabel],
        ["waist", "Waist"],
        ["hip", "Hip"],
        ["shoulder", "Shoulder width"],
        ["sleeve", "Sleeve length"],
        ["upperArm", "Upper arm"],
        ["wrist", "Wrist / cuff"],
        ["armhole", "Armhole"],
        ["shirtLength", "Dress length"],
      ];
    }
    case "SKIRTS": return [["waist", "Waist"], ["hip", "Hip"], ["trouserLength", "Skirt length"]];
    case "BAGS": return [["bagHeight", "Bag height"], ["bagWidth", "Bag width"], ["bagDepth", "Bag depth"], ["strapLength", "Strap length"]];
    case "SCARVES": return [["length", "Scarf length"], ["width", "Scarf width"]];
    case "HATS": return [["headCircumference", "Head circumference"]];
    case "BELTS": return [["waist", "Waist"], ["length", "Belt length"]];
    case "JEWELLERY": return [["length", "Item length"]];
    default: return [["length", "Item length"], ["width", "Item width"]];
  }
}
