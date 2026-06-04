export default [
  {
    name: "eth_blockNumber",
    description: "Get the number of the lastest block mined",
    inputSchema: {
      type: "object",
      properties: {},
      required: []
    }
  },
  {
    name: "eth_getBalance",
    description: "Get the balance of an Ethereum address in hex/wei",
    inputSchema: {
      type: "object",
      properties: {
        address: { type: "string", description: "The Ethereum address to query" },
        blockTag: { type: "string", description: "Block tag, e.g., 'latest'" }
      },
      required: ["address"]
    }
  },
  {
    name: "eth_call",
    description: "Execute a read-only smart contract call",
    inputSchema: {
      type: "object",
      properties: {
        to: { type: "string", description: "The contract address" },
        data: { type: "string", description: "The encoded ABI data for the function call" },
        blockTag: { type: "string", description: "Block tag, e.g., 'latest'" }
      },
      required: ["to", "data"]
    }
  },
  {
    name: "execute_eth_rpc",
    description: "Execute any arbitrary standard Ethereum JSON-RPC method. Use this for ALL other EVM interactions (e.g. eth_getBlockByNumber, eth_getTransactionReceipt, eth_getLogs).",
    inputSchema: {
      type: "object",
      properties: {
        method: { type: "string", description: "The standard EVM RPC method name (e.g., 'eth_getBlockByNumber')" },
        params: { type: "array", description: "Array of parameters required for the RPC call" }
      },
      required: ["method", "params"]
    }
  }
];
