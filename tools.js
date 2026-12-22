/**z
 * tools.js
 * ----------------------------------------------------------------
 * This file has TWO jobs, and it's important to see them as separate:
 *
 * 1. TOOL DECLARATIONS  -> JSON schemas that describe each function
 *    to Gemini. This is the ONLY thing the model ever sees. It reads
 *    these descriptions and decides "should I call this, and with
 *    what arguments?" It never sees the actual JS code below.
 *
 * 2. TOOL IMPLEMENTATIONS -> the real JS functions that actually run
 *    when your agent decides to execute a call. This is 100% your
 *    code, your rules, your data source. Swap the mock arrays below
 *    for a real DB / API call later and nothing else in the agent
 *    needs to change.
 * ----------------------------------------------------------------
 */

// ---- Mock "database" ----------------------------------------------------

const BIKES = [
  {
    id: "hero-splendor-plus",
    name: "Hero Splendor Plus",
    type: "commuter",
    priceINR: 78000,
    mileageKmpl: 65,
    engineCC: 100,
    terrain: ["city", "highway"],
  },
  {
    id: "royal-enfield-hunter-350",
    name: "Royal Enfield Hunter 350",
    type: "cruiser",
    priceINR: 180000,
    mileageKmpl: 36,
    engineCC: 350,
    terrain: ["city", "highway"],
  },
  {
    id: "ktm-duke-250",
    name: "KTM Duke 250",
    type: "sports",
    priceINR: 260000,
    mileageKmpl: 30,
    engineCC: 250,
    terrain: ["city", "highway", "hills"],
  },
  {
    id: "trek-marlin-7",
    name: "Trek Marlin 7 (mountain bicycle)",
    type: "mountain-bicycle",
    priceINR: 65000,
    mileageKmpl: null,
    engineCC: 0,
    terrain: ["hills", "off-road"],
  },
];

const SERVICE_CENTERS = {
  varanasi: ["Hero Service Point, Lanka", "RE Service Center, Sigra"],
  delhi: ["Hero Mega Service, Karol Bagh", "KTM Service Hub, Nehru Place"],
  mumbai: ["Hero Service Center, Andheri", "RE Studio, Bandra"],
};

// ---- 1. Tool declarations (what Gemini sees) -----------------------------

export const toolDeclarations = [
  {
    type: "function",
    name: "search_bikes",
    description:
      "Search the bike catalog by max budget (INR), bike type, and/or terrain. Returns a short list of matching bikes with id, name, and price.",
    parameters: {
      type: "object",
      properties: {
        max_budget_inr: {
          type: "number",
          description: "Maximum budget in Indian Rupees.",
        },
        type: {
          type: "string",
          enum: ["commuter", "cruiser", "sports", "mountain-bicycle"],
          description: "Category of bike the user wants.",
        },
        terrain: {
          type: "string",
          enum: ["city", "highway", "hills", "off-road"],
          description: "Primary terrain the user will ride on.",
        },
      },
      required: [],
    },
  },
  {
    type: "function",
    name: "get_bike_details",
    description:
      "Get full specs for one specific bike using its id (returned by search_bikes).",
    parameters: {
      type: "object",
      properties: {
        bike_id: { type: "string", description: "The bike's id." },
      },
      required: ["bike_id"],
    },
  },
  {
    type: "function",
    name: "calculate_emi",
    description:
      "Calculate the monthly EMI (loan installment) for buying a bike, given price, down payment, tenure, and annual interest rate.",
    parameters: {
      type: "object",
      properties: {
        price_inr: { type: "number", description: "On-road price in INR." },
        down_payment_inr: { type: "number", description: "Amount paid upfront in INR." },
        tenure_months: { type: "number", description: "Loan tenure in months, e.g. 24." },
        annual_interest_rate_percent: {
          type: "number",
          description: "Annual interest rate as a percentage, e.g. 9.5. Default to 9.5 if the user doesn't specify.",
        },
      },
      required: ["price_inr", "down_payment_inr", "tenure_months"],
    },
  },
  {
    type: "function",
    name: "find_service_centers",
    description: "Find authorized service centers in a given city.",
    parameters: {
      type: "object",
      properties: {
        city: { type: "string", description: "City name, e.g. 'Varanasi'." },
      },
      required: ["city"],
    },
  },
];

// ---- 2. Tool implementations (what actually runs) -------------------------

function search_bikes({ max_budget_inr, type, terrain }) {
  let results = BIKES;
  if (max_budget_inr) results = results.filter((b) => b.priceINR <= max_budget_inr);
  if (type) results = results.filter((b) => b.type === type);
  if (terrain) results = results.filter((b) => b.terrain.includes(terrain));

  return {
    count: results.length,
    bikes: results.map((b) => ({ id: b.id, name: b.name, priceINR: b.priceINR })),
  };
}

function get_bike_details({ bike_id }) {
  const bike = BIKES.find((b) => b.id === bike_id);
  if (!bike) return { error: `No bike found with id '${bike_id}'.` };
  return bike;
}

function calculate_emi({
  price_inr,
  down_payment_inr,
  tenure_months,
  annual_interest_rate_percent = 9.5,
}) {
  const principal = price_inr - down_payment_inr;
  if (principal <= 0) {
    return { error: "Down payment covers or exceeds the price. No loan needed." };
  }
  const monthlyRate = annual_interest_rate_percent / 12 / 100;
  const emi =
    (principal * monthlyRate * Math.pow(1 + monthlyRate, tenure_months)) /
    (Math.pow(1 + monthlyRate, tenure_months) - 1);

  return {
    principal_inr: Math.round(principal),
    monthly_emi_inr: Math.round(emi),
    total_payable_inr: Math.round(emi * tenure_months),
    tenure_months,
    annual_interest_rate_percent,
  };
}

function find_service_centers({ city }) {
  const key = city.trim().toLowerCase();
  const centers = SERVICE_CENTERS[key];
  if (!centers) return { city, centers: [], note: "No centers found in mock data for this city." };
  return { city, centers };
}


// ---- Dispatcher: routes a tool name to its real function -------------------

const implementations = {
  search_bikes,
  get_bike_details,
  calculate_emi,
  find_service_centers,
};

export async function executeTool(name, args) {
  const fn = implementations[name];
  if (!fn) {
    return { error: `Unknown tool '${name}'` };
  }
  try {
    return await fn(args);
  } catch (err) {
    // Never let a tool crash the whole agent - hand the error back to
    // the model as data so it can explain the problem to the user.
    return { error: err.message };
  }
}
