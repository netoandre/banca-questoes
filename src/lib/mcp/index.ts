import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listClassesTool from "./tools/list-classes";
import createClassTool from "./tools/create-class";
import listQuestionsTool from "./tools/list-questions";
import createQuestionTool from "./tools/create-question";
import listExamsTool from "./tools/list-exams";
import getExamVersionsTool from "./tools/get-exam-versions";

const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "banca",
  title: "Banca.",
  version: "0.1.0",
  instructions: "Ferramentas do Banca para professores gerenciarem turmas, banco de questões, provas e gabaritos salvos.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [
    listClassesTool,
    createClassTool,
    listQuestionsTool,
    createQuestionTool,
    listExamsTool,
    getExamVersionsTool,
  ],
});