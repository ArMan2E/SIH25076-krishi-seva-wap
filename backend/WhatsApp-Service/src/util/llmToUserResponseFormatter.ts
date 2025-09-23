// ```json
// {
//   "advisory": "আলুর এফিড নিয়ন্ত্রণের জন্য স্পিনেটোরাম 11.7% SC ব্যবহার করুন",
//   "steps": [
//     {
//       "number": 1,
//       "description": "প্রথমে, আপনার আলুর ক্ষেতে এফিডের উপস্থিতি পরীক্ষা করুন"
//     },
//     {
//       "number": 2,
//       "description": "যদি এফিড দেখা দেয়, তাহলে স্পিনেটোরাম 11.7% SC ব্যবহার করুন"
//     },
//     {
//       "number": 3,
//       "description": "প্রতি লিটার জলে 1 মিলি স্পিনেটোরাম 11.7% SC মিশিয়ে গুলে স্প্রে করুন"
//     }
//   ],
//   "checklist": [
//     "আলুর ক্ষেতে এফিডের উপস্থিতি পরীক্ষা করুন",
//     "স্পিনেটোরাম 11.7% SC ব্যবহার করুন",
//     "প্রতি লিটার জলে 1 মিলি স্পিনেটোরাম 11.7% SC মিশিয়ে গুলে স্প্রে করুন"
//   ],
//   "sources": [
//     {
//       "doc_id": "KCC Answer: স্পিনেটোরাম 11.7% SC @ ১ মিলি করে প্রতি লিটার জলে গুলে স্প্রে করতে পারেন",
//       "retrieval_score": 0.8
//     }
//   ],
//   "confidence": "high",
//   "disclaimer": "স্পিনেটোরাম 11.7% SC ব্যবহারের আগে পরিচিত ব্যবহারের নিরাপত্তা প্রয়োজনীয়তা অনুসরণ করুন"
// }
// ```
export const formatAdvisoryReplyMessage = (llmResponse: any): string => {
  const advisoryTitle = llmResponse.advisory ?? "N/A";

  const advisorySteps =
    Array.isArray(llmResponse.steps) && llmResponse.steps.length > 0
      ? llmResponse.steps
          .map((step: any) => `${step.number}. ${step.description || "N/A"}`)
          .join("\n")
      : "No steps available.";

  const advisoryChecklist =
    Array.isArray(llmResponse.checklist) && llmResponse.checklist.length > 0
      ? `\nChecklist:\n${llmResponse.checklist
          .map((check: string) => `- ${check}`)
          .join("\n")}`
      : "";

  const advisoryDisclaimer = llmResponse.disclaimer
    ? `\n\n${llmResponse.disclaimer}`
    : "";

  return `Farmer Suggestion: ${advisoryTitle}

Advisory Steps:
${advisorySteps}${advisoryChecklist}${advisoryDisclaimer}`;
};
