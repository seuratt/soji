import { syncJobsMirror } from "../src/lib/jobs-mirror";

syncJobsMirror().then((result) => {
  console.log(JSON.stringify(result));
}).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
