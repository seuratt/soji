import { z } from "zod";
import { CvAnalysisResult } from "../src/lib/cv/schema";
import { writeFileSync } from "node:fs";
writeFileSync(new URL("../soji-cv-agent/schema.json", import.meta.url).pathname, JSON.stringify(z.toJSONSchema(CvAnalysisResult), null, 2));
