import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";

async function main() {
  console.log("Connecting to the EVM MCP server...");

  let client;
  let transport;
  const maxRetries = 10;
  for (let i = 1; i <= maxRetries; i++) {
    try {
      // Re-initialize client and transport on each attempt to ensure a clean state.
      transport = new SSEClientTransport(new URL("http://127.0.0.1:3001/sse"));
      client = new Client(
        { name: "geth-balance-checker", version: "1.0.0" },
        { capabilities: { tools: {} } }
      );

      await client.connect(transport);
      console.log("Connected successfully via SSE!\n");
      break;
    } catch (err) {
      if (i === maxRetries) {
        console.error("Failed to connect after multiple retries.");
        throw err;
      }
      console.log(`Server not ready (attempt ${i}/${maxRetries}). Retrying in 3 seconds...`);
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }

  // Fetching tools to confirm the exact name of the balance tool
  const tools = await client.listTools();
  console.log("Available tools on the server:", tools.tools.map(t => t.name).join(", "));

  // Replace these with the addresses from your .env file comments
  const addresses = [
    "0x544Bf0702300bF1d9820ADd58e17a609b7A0eF6a",
    "0x02E1FB81D75e21bD581Cc4D5dDeE642e5dA4c7e1"
  ];

  for (const address of addresses) {
    try {
      // Note: Assuming the package exposes a standard tool named 'eth_getBalance'
      // If the tool has a slightly different name (e.g. 'get_balance'), adjust it here.
      const response = await client.callTool({
        name: "eth_getBalance",
        arguments: {
          address: address,
          blockTag: "latest"
        }
      });

      // The server returns a JSON stringified hex value (e.g., '"0x1bc16d674ec80000"')
      const rawHex = JSON.parse(response.content[0].text);
      // Convert hex Wei to standard decimal ETH
      const ethBalance = Number(BigInt(rawHex)) / 1e18;

      console.log(`\nBalance for ${address}:`);
      console.log(`${ethBalance} ETH`);
    } catch (err) {
      console.error(`\nFailed to get balance for ${address}:`, err.message);
    }
  }

  // Test the new full-provider wildcard tool
  try {
    console.log("\n--- Testing dynamic execute_eth_rpc ---");
    console.log("Querying latest block number...");
    const blockRes = await client.callTool({
      name: "execute_eth_rpc",
      arguments: {
        method: "eth_getBlockByNumber",
        params: ["latest", false]
      }
    });
    const blockData = JSON.parse(blockRes.content[0].text);
    console.log(`Latest Block Number: ${parseInt(blockData.number, 16)}`);
  } catch (err) {
    console.error("\nFailed to execute dynamic RPC:", err.message);
  }

  // Close the SSE connection so the Node process can exit gracefully
  await transport.close();
}

main().catch(console.error);
