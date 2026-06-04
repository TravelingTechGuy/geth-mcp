import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import ollama from "ollama";
import readline from "readline/promises";

// Update this to match your exact local Ollama model tag!
const MODEL_NAME = "qwen3-coder";

async function main() {
  console.log("Connecting to the EVM MCP server...");

  let mcpClient;
  let transport;
  const maxRetries = 10;
  for (let i = 1; i <= maxRetries; i++) {
    try {
      transport = new SSEClientTransport(new URL("http://127.0.0.1:3001/sse"));
      mcpClient = new Client(
        { name: "geth-ai-agent", version: "1.0.0" },
        { capabilities: { tools: {} } }
      );
      await mcpClient.connect(transport);
      console.log("Connected successfully via SSE!\n");
      break;
    } catch (err) {
      if (i === maxRetries) throw err;
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }

  // 1. Fetch tools from MCP
  const mcpTools = await mcpClient.listTools();

  // 2. Convert MCP tool format into Ollama's expected function format
  const ollamaTools = mcpTools.tools.map(tool => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.inputSchema // MCP uses 'inputSchema', Ollama expects 'parameters'
    }
  }));

  console.log(`Loaded ${ollamaTools.length} tools. Chat session started! (Type 'exit' to quit)\n`);

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const messages = []; // This array holds our conversation history

  while (true) {
    let prompt;
    try {
      prompt = await rl.question("\nYou: ");
    } catch (err) {
      if (err.code === 'ABORT_ERR') {
        console.log("\nExiting chat...");
        break;
      }
      throw err;
    }
    if (prompt.toLowerCase() === 'exit') break;

    messages.push({ role: 'user', content: prompt });

    // 3. Send prompt and tools to Ollama
    let response = await ollama.chat({
      model: MODEL_NAME,
      messages: messages,
      tools: ollamaTools
    });

    messages.push(response.message);

    // 4. Check if Ollama wants to use a tool (like eth_getBalance)
    if (response.message.tool_calls && response.message.tool_calls.length > 0) {
      for (const toolCall of response.message.tool_calls) {
        console.log(`\n[Agent executing tool: ${toolCall.function.name}]`);

        try {
          // 5. Execute the tool against our MCP Server
          const mcpRes = await mcpClient.callTool({
            name: toolCall.function.name,
            arguments: toolCall.function.arguments
          });

          console.log(`[Tool Result: ${mcpRes.content[0].text}]`);

          // 6. Provide the raw hex/blockchain result back to Ollama
          messages.push({
            role: 'tool',
            content: mcpRes.content[0].text,
            name: toolCall.function.name
          });
        } catch (err) {
          console.error(`Tool execution failed: ${err.message}`);
          messages.push({ role: 'tool', content: `Error: ${err.message}`, name: toolCall.function.name });
        }
      }

      // 7. Request a final natural language summary from Ollama now that it has the data
      response = await ollama.chat({ model: MODEL_NAME, messages: messages });
      messages.push(response.message);
    }

    console.log(`\nAI: ${response.message.content}`);
  }

  rl.close();
  await transport.close();
}

main().catch(console.error);
