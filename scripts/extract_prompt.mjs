import fs from 'fs';
import readline from 'readline';

const rl = readline.createInterface({
  input: fs.createReadStream('C:/Users/HP/.gemini/antigravity/brain/e85f5a65-c69c-4ca0-bb84-dc1e3cd88dae/.system_generated/logs/transcript_full.jsonl')
});

rl.on('line', (line) => {
  if (line.includes('"type":"USER_INPUT"') && line.includes('ROUND 13 (MASTER)')) {
    try {
      const data = JSON.parse(line);
      fs.writeFileSync('temp_r13_user_prompt.txt', data.content);
      console.log('Saved USER_INPUT content to temp_r13_user_prompt.txt, length:', data.content.length);
    } catch (e) {
      console.error(e);
    }
  }
});

