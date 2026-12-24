export const MCP_URL = 'https://mirairadar.com/api/mcp';

/** Cursor など、設定ファイルに URL を書いてつなぐアプリ向け。案内ページとデータ取得の小窓で使う */
export const MCP_CONFIG = JSON.stringify({ mcpServers: { mirairadar: { url: MCP_URL } } }, null, 2);
