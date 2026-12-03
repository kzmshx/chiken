// Entry point of the chiken CLI. The body is node/cli/main.ts and the command table is node/cli/commands/.
//
//   chiken [--folder <data folder>] [--json] [--dry-run] [--force] <noun> <verb> …

import { main } from './cli/main';

void main(process.argv.slice(2));
