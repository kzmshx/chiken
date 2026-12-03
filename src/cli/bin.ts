// Entry point of the chiken CLI. The body is src/cli/main.ts and the command table is src/cli/commands/.
//
//   chiken [--folder <data folder>] [--json] [--dry-run] [--force] <noun> <verb> …

import { main } from './main';

void main(process.argv.slice(2));
