# Bike Assistant Agent



A lightweight, framework-free AI agent that helps users discover bikes, calculate loan EMIs, and find service centers. It demonstrates Gemini function calling (tool use) with a complete terminal chat loop, including conversation memory and transparent tool execution.

> **Built for learning:** the implementation exposes every step of the agent loop so you can understand how an AI model chooses tools and processes their results.

## Features

- 🔍 Search bikes by budget, use case, and engine capacity
- 💰 Calculate monthly EMI for a bike loan
- 📍 Find bike service centers by city
- 🧠 Maintain server-side conversation context with Gemini
- 🛠️ Execute real JavaScript functions from model-generated tool calls
- 👀 Display each tool call and its arguments in the terminal
- 🧩 Add new capabilities by updating a single file

## How It Works-

```text
User prompt
    │
    ▼
Gemini Interactions API
    │
    ├── No tool needed ───────────────► Final response
    │
    └── Tool call requested
             │
             ▼
       Execute local function
             │
             ▼
       Return tool result to Gemini
             │
             ▼
       Repeat until a final response
```

The agent keeps conversation state through the Gemini `previous_interaction_id` field. You do not need to manually resend the complete chat history.

## Prerequisites

- Node.js 18 or newer
- A Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)
- npm (included with Node.js)

## Installation

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
cd YOUR_REPOSITORY

# Install dependencies
npm install

# Create an environment file
cp .env.example .env
```

Open `.env` and add your API key:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

## Usage

Start the terminal chat interface:

```bash
npm start
```

Example conversation:

```text
> I have a budget of 1 lakh and want something for city commuting

→ calling search_bikes({"budget":100000,"use":"city"})

> Tell me more about the second one

→ calling get_bike_details({"bikeId":"..."})

> If I put down 20,000 and take a 24-month loan, what's the EMI?

→ calling calculate_emi({"bikePrice":...,"downPayment":20000,"months":24})

> Are there any service centers in Varanasi?

→ calling find_service_centers({"city":"Varanasi"})
```

Type `exit` or press `Ctrl+C` to stop the chat.

## Project Structure

```text
.
├── agent.js       # Generic agent loop and terminal chat interface
├── tools.js       # Tool declarations, implementations, and mock data
├── package.json   # Dependencies and npm scripts
├── .env.example   # Example environment configuration
└── README.md      # Project documentation
```

### `tools.js`

Defines what Gemini can call:

- `toolDeclarations`: JSON-style schemas describing each tool
- `BIKES`: sample bike catalog
- `SERVICE_CENTERS`: sample service-center data
- `implementations`: JavaScript functions executed for tool calls

### `agent.js`

Controls the agent loop:

1. Sends the user prompt to Gemini
2. Checks whether Gemini requested a tool
3. Executes the matching JavaScript function
4. Sends the result back to Gemini
5. Repeats until Gemini produces a final answer

## Extending the Agent

New capabilities only need to be added to `tools.js`:

1. Add a tool schema to `toolDeclarations`.
2. Create the matching JavaScript function.
3. Add the function to the `implementations` object.

No changes to `agent.js` are required because the loop is tool-agnostic.

Example:

```js
// Add this declaration to toolDeclarations
{
  name: "check_stock",
  description: "Check whether a bike is currently available",
  parameters: {
    type: "object",
    properties: {
      bikeId: { type: "string", description: "Bike identifier" }
    },
    required: ["bikeId"]
  }
}

// Implement and register the tool
async function checkStock({ bikeId }) {
  return { bikeId, inStock: true };
}

implementations.checkStock = checkStock;
```

Replace the mock data in `tools.js` with database queries or API calls for a production application.

## API and Model Notes

This project uses the Gemini **Interactions API** through `client.interactions.create`.

- It manages conversation context server-side using `previous_interaction_id`.
- Tool results are sent back as structured content blocks.
- The default model is `gemini-3.6-flash`, selected because the Interactions API requires a Gemini 3.x model for this tool-response format.
- Older 2.x models may return:

  ```text
  Multimodal function responses are not supported for this model.
  ```

If Google renames or deprecates the configured model, update the model name in `agent.js` to the latest available Gemini 3.x Flash model.

## Security

- Never commit `.env` or your Gemini API key.
- `.env.example` is safe to commit; it should only contain variable names.
- Keep an eye on API usage and billing in Google AI Studio.
- Add authentication, rate limiting, validation, and logging before exposing the agent publicly.

## Contributing

Contributions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes and test them locally.
4. Open a pull request with a clear description.

For bug reports or feature requests, please open an issue.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
