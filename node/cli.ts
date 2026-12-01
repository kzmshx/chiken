// chiken の CLI の入口。本体は node/cli/main.ts、命令の表は node/cli/commands/。
//
//   chiken [--root <データフォルダ>] [--json] [--dry-run] [--force] <名詞> <動詞> …

import { main } from './cli/main';

void main(process.argv.slice(2));
