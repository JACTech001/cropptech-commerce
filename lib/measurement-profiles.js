export function getMeasurementFields(productType, audience = "Unisex", measurementConfig = {}) {
  const isWomen = audience === "Women";
  const chestLabel = isWomen ? "Bust" : audience === "Unisex" ? "Chest / bust" : "Chest";
  const sleeveStyle = measurementConfig?.sleeveStyle || "LONG";
  const topSleeveStyle = measurementConfig?.topSleeveStyle || "LONG";
  const topFields = (style, lengthKey = "shirtLength", lengthLabel = "Shirt length") => {
    const fields = [["chest", chestLabel], ["waist", "Waist"], ["shoulder", "Shoulder width"]];
    if (style === "LONG") fields.push(["sleeve", "Long sleeve length"], ["upperArm", "Upper arm"], ["wrist", "Wrist / cuff"]);
    else if (style === "SHORT") fields.push(["sleeve", "Short sleeve length"], ["upperArm", "Upper arm"]);
    else fields.push(["armhole", "Armhole"]);
    fields.push([lengthKey, lengthLabel], ["neck", "Neck"]);
    return fields;
  };
  const bottomFields = [["waist", "Waist"], ["hip", "Hip"], ["thigh", "Thigh"], ["trouserLength", "Trouser length"], ["inseam", "Inside leg"], ["legOpening", "Leg opening"]];
  switch (productType) {
    case "SHIRTS": return topFields(sleeveStyle);
    case "JACKETS": return topFields(sleeveStyle, "shirtLength", "Jacket length");
    case "TROUSERS": return bottomFields;
    case "SHORTS": return [["waist", "Waist"], ["hip", "Hip"], ["thigh", "Thigh"], ["trouserLength", "Shorts length"], ["legOpening", "Leg opening"]];
    case "SETS": return [...topFields(topSleeveStyle, "shirtLength", "Top length"), ...bottomFields.filter(([key]) => key !== "waist")];
    case "DRESSES": {
      const fields = [["chest", isWomen ? "Bust" : chestLabel], ["waist", "Waist"], ["hip", "Hip"], ["shoulder", "Shoulder width"]];
      if (sleeveStyle === "LONG") fields.push(["sleeve", "Long sleeve length"], ["upperArm", "Upper arm"], ["wrist", "Wrist / cuff"]);
      else if (sleeveStyle === "SHORT") fields.push(["sleeve", "Short sleeve length"], ["upperArm", "Upper arm"]);
      else fields.push(["armhole", "Armhole"]);
      fields.push(["shirtLength", "Dress length"]);
      return fields;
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
