/**
 * agent.js
 * ----------------------------------------------------------------
 * The actual "agent loop". Run this file and chat with it in your
 * terminal. Try things like:
 *
 *   > I have a budget of 1 lakh, want something for city commuting
 *   > tell me more about the second one
 *   > if I put down 20000 and take a 24 month loan, what's the EMI?
 *   > any service centers in Varanasi?
 *
 * How the loop works, step by step:
 *   1. Send the user's message to Gemini, along with the tool list.
 *   2. Gemini's reply comes back as a list of "steps". Some steps are
 *      plain text, some are `function_call` steps (Gemini asking us
 *      to run something).
 *   3. If there ARE function_call steps: actually execute them with
 *      our real code (tools.js), then send the results back to
 *      Gemini using `previous_interaction_id` so it has full context.
 *   4. Repeat step 2-3 until Gemini responds with no more function
 *      calls - that's the final, user-facing answer.
 * ----------------------------------------------------------------
 */

import { GoogleGenAI } from "@google/genai";
import readline from "node:readline";
import "dotenv/config";
import { toolDeclarations, executeTool } from "./tools.js";
import chalk from "chalk";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// IMPORTANT: the Interactions API sends tool results back as
// "content blocks" (see functionResults below), and that format is
// only supported by Gemini 3.x models. Gemini 2.5 and earlier will
// throw: "Multimodal function responses are not supported for this
// model." So for agents/tool-calling with this API, stick to a 3.x
// model. Check https://ai.google.dev/gemini-api/docs/models for
// what's currently available on your key.
const MODEL = "gemini-3.6-flash";

const SYSTEM_INSTRUCTION = `You are a friendly bike-buying assistant for a shop in India.
- Use the available tools to look up real bike data, specs, EMI numbers, and service centers.
  Never invent prices, specs, or EMI figures yourself - always call a tool for anything numeric.
- Keep replies short and conversational, like a helpful salesperson, not a report.
- If the user's request is vague (e.g. just "suggest a bike"), ask ONE short clarifying
  question (budget, or usage) before searching.
- Prices are in INR.`;

/**
 * Runs one full agent turn: send input, execute any tool calls Gemini
 * asks for, keep looping until we get a plain final answer.
 */
async function runAgentTurn(userInput, previousInteractionId) {
  let interaction = await ai.interactions.create({
    model: MODEL,
    input: userInput,
    tools: toolDeclarations,
    system_instruction: SYSTEM_INSTRUCTION,
    previous_interaction_id: previousInteractionId, // undefined on turn 1 = fine
  });

  // Keep resolving tool calls until Gemini stops asking for any.
  while (true) {
    const functionCalls = interaction.steps.filter((s) => s.type === "function_call");
    if (functionCalls.length === 0) break;

    // Execute every requested call (there can be more than one - e.g.
    // Gemini might call search_bikes and find_service_centers together).
    const functionResults = [];
    for (const call of functionCalls) {
      console.log(chalk.dim(`  → calling ${call.name}(${JSON.stringify(call.arguments)})`));
      const result = await executeTool(call.name, call.arguments);
      functionResults.push({
        type: "function_result",
        name: call.name,
        call_id: call.id,
        result: [{ type: "text", text: JSON.stringify(result) }],
      });
    }

    // Send the results back so Gemini can decide: call another tool,
    // or write the final answer.
    interaction = await ai.interactions.create({
      model: MODEL,
      input: functionResults,
      tools: toolDeclarations,
      system_instruction: SYSTEM_INSTRUCTION,
      previous_interaction_id: interaction.id,
    });
  }

  return { text: interaction.output_text, interactionId: interaction.id };
}

// ---- Simple terminal chat loop --------------------------------------------

async function main() {
  if (!process.env.GEMINI_API_KEY) {
    console.error(chalk.red("Missing GEMINI_API_KEY. Copy .env.example to .env and add your key."));
    process.exit(1);
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

  console.log(chalk.yellow("Bike Assistant ready. Type 'exit' to quit.\n"));

  let previousInteractionId = undefined;

  while (true) {
    const userInput = await ask(chalk.green("You: "));
    if (userInput.trim().toLowerCase() === "exit") break;

    try {
      const { text, interactionId } = await runAgentTurn(userInput, previousInteractionId);
      previousInteractionId = interactionId; // this is our "memory" between turns
      console.log(`\nAgent: ${chalk.blue(text)}\n`);
    } catch (err) {
      console.error(chalk.red("Error:", err.message));
    }
  }

  rl.close();
}

main();
