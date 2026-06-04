import 'dotenv/config'
import express from "express";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import tools from "./tools.js";

const app = express();
const server = new Server(
  { name: "geth-mcp-server", version: "1.0.0" },
  { capabilities: { tools: {} } }
);
//get the RPC URL from the docker environment, or the .env file
const rpcUrl = process.env.GETH_URL || process.env.GETH_RPC_URL || "http://127.0.0.1:8545";

// 1. Expose our available tools
server.setRequestHandler(ListToolsRequestSchema, async () => ({tools}));

// 2. Handle the tool execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  let method = "";
  let params = [];

  switch (request.params.name) {
    case "eth_blockNumber":
      method = "eth_blockNumber"
      params = []
      break;
    case "eth_getBalance":
      method = "eth_getBalance";
      params = [request.params.arguments.address, request.params.arguments.blockTag || "latest"];
      break;
    case "eth_call":
      method = "eth_call";
      params = [
        { to: request.params.arguments.to, data: request.params.arguments.data },
        request.params.arguments.blockTag || "latest"
      ];
      break;
    case "execute_eth_rpc":
      method = request.params.arguments.method;
      params = request.params.arguments.params;
      break;
    default:
      throw new Error(`Tool not found: ${request.params.name}`);
  }

  console.log(`calling ${method} with params: ${JSON.stringify(params)}`);

  try {
    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", method, params, id: 1 })
    });

    const data = await res.json();
    if (data.error) throw new Error(data.error.message);
    console.log(`Raw response: ${JSON.stringify(data)}`);

    // Enrich the result for eth_getBalance so LLMs don't have to do large hex math
    if (method === "eth_getBalance" && typeof data.result === "string") {
      const wei = BigInt(data.result);
      const eth = Number(wei) / 1e18;
      const enrichedResult = { hex: data.result, wei: wei.toString(), eth: eth };
      return { content: [{ type: "text", text: JSON.stringify(enrichedResult) }] };
    }

    return { content: [{ type: "text", text: JSON.stringify(data.result) }] };
  } catch (err) {
    console.error(err);
    return { isError: true, content: [{ type: "text", text: `Error: ${err.message}` }] };
  }
});

// 3. Setup the SSE transport
let transport;
app.get("/sse", async (req, res) => {
  transport = new SSEServerTransport("/messages", res);
  await server.connect(transport);
});

app.post("/messages", async (req, res) => {
  if (transport) await transport.handlePostMessage(req, res);
  else res.status(503).send("SSE connection not established");
});

const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || "0.0.0.0";
app.listen(PORT, HOST, () => console.log(`EVM MCP Server listening on http://${HOST}:${PORT}/sse\nEVM RPC URL: ${rpcUrl}`));
