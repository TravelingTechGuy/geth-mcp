# Geth MCP AI Agent

This project is an AI-powered Ethereum assistant that leverages the **Model Context Protocol (MCP)** to interact with an EVM-compatible blockchain node (like Geth).

It connects a local Large Language Model (via Ollama) to an Ethereum node, allowing the AI to autonomously query blockchain states, check wallet balances, execute smart contract reads, and run arbitrary RPC commands.

## How the MCP Server Works

The **Model Context Protocol (MCP)** acts as a standardized bridge between AI models and external data sources or tools. In this project:

1. **Tools Registration:** The MCP Server (`server/mcp-server.mjs`) registers a set of blockchain tools (defined in `server/tools.js`) such as `eth_blockNumber`, `eth_getBalance`, `eth_call`, and a catch-all `execute_eth_rpc`.
2. **SSE Transport:** The server exposes these tools to clients using **Server-Sent Events (SSE)** via an Express server listening on port `3001`.
3. **Execution & Translation:** When the AI model decides it needs blockchain data to answer your question, the AI Client requests the MCP Server to execute a specific tool. The server translates this into an Ethereum JSON-RPC request (`POST /` to the Geth node URL), fetches the raw hex data, and enriches it (e.g., converting Wei to ETH) before sending it back to the LLM context.
4. **AI Processing:** The AI reads the real-time blockchain data and synthesizes a natural language response for you.

---

## Prerequisites

- **Docker & Docker Compose** (for running the Geth EVM node and the MCP Server)
- **Node.js (v18+)** (for running the local client)
- **Ollama** (for running the local LLM)

---

## 1. Running the Docker Containers (EVM & MCP Server)

Depending on your setup, you likely have a `docker-compose.yml` that provisions both the local Geth node and the MCP server.

To start the environment, run:

```bash
# Build and start the containers in detached mode
docker-compose up -d --build
```

*Note: If you are running the containers manually instead of using Docker Compose, you will need to start your EVM node first (exposing port `8545`), and then run your MCP server container ensuring it has the environment variable `GETH_URL=http://<YOUR_EVM_IP>:8545` and exposes port `3001`.*

Verify the containers are running:
```bash
docker ps
```
You should see your EVM node listening on `8545` and your MCP Server listening on `3001`.

---

## 2. Running Ollama with `qwen3-coder`

The client requires Ollama to provide the local AI model.

1. **Start the Ollama service** (if it isn't already running in the background):
   ```bash
   ollama serve
   ```
2. **Pull the required model**:
   Open a new terminal and pull the model specified in the client. (Update the tag if your local environment requires a different specific version, e.g., `qwen2.5-coder`).
   ```bash
   ollama pull qwen3-coder
   ```

---

## 3. Running the Client

With your EVM node, MCP server, and Ollama all running, you can now start the AI chat agent.

1. **Install dependencies** (if you haven't already):
   ```bash
   npm install
   ```
2. **Start the chat client**:
   ```bash
   npm run start-client
   # or
   node client/ai-client.mjs
   ```

You should see a success message indicating the client has connected to the EVM MCP server via SSE and successfully loaded the tools.

---

## Sample Questions

Once the chat session has started, you can talk to the blockchain using natural language! Here are a few things you can ask:

- **Check Block Height:**
  > *"What is the latest block number on the network?"*
- **Check Balances:**
  > *"Can you get the balance of `0x...`?"*
  > *"Check how much ETH the address `0x...` has."*
- **Arbitrary RPC Execution:**
  > *"Can you fetch the transaction receipt for `0x...`?"* (This will trigger `execute_eth_rpc`)
  > *"Get the details for block number 100."*
- **Smart Contract Interaction:**
  > *"Call the contract at `0x...` with the encoded data `0x...` and tell me what it returns."*

Type `exit` at any time to quit the chat session.

---

## Teardown

When you are done experimenting, you can cleanly stop all services.

1. **Stop the Chat Client:**
   Press `Ctrl+C` or type `exit` in the client terminal.
2. **Stop the Docker Containers:**
   Navigate to your project directory and tear down the EVM and MCP server containers:
   ```bash
   docker-compose down
   ```
   *(If you want to wipe the blockchain data volumes as well, you can run `docker compose down -v`)*
3. **Stop Ollama (Optional):**
   If you started `ollama serve` manually in a terminal, simply press `Ctrl+C` in that terminal window.
