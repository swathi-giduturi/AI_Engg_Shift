Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Design review: questions a senior engineer would ask

Answer these in writing in `docs/design-answers.md`. Do it at the end of 7.1. Do it again after 7.3 with your measured numbers. There are no answers here. A vague answer will be challenged.

Rules for your answers:

- Point to a file, diagram, table row or measured number.
- If you do not know, say "not measured" and say how you would measure it.
- Do not quote the 4x and 15x token figures as your own results (6.5).

## Problem and scope

1. Who reads the triage report, and what do they do with it? What happens if they ignore it?
2. What does a wrong answer cost here: a wrong cause label, a missed real bug, a duplicate defect?
3. Which step is worth the money to automate, and which is not?
4. What did you leave out on purpose, and why is it safe to leave it out?

## Architecture

5. For each agent, what is the simplest design that would do its job? What measured or named failure made you climb?
6. Could a single LLM call with good examples do this? Did you test it?
7. Which parts are independent? Which share context? How does that change your design?
8. Why is each tool in the MCP server and not inside your own loop? Who else could use it?
9. Where does a person step in? What happens if they never reply?
10. What does the platform return if one agent fails halfway? Is a partial result useful?
11. What stops a failed worker from being retried forever?
12. If you removed one agent, what would get worse, and how would you know?

## MCP server and tools

13. What does each tool check in its schema, and what does it check in its own code?
14. What does the model see when a tool fails? Can it recover on its own?
15. How big can a tool result get? What happens if it is too big?
16. How do you test a tool without a model? How do you test it from a client?
17. Which tool changes data? Who can call it? What stops a wrong call?
18. A tool works in the Inspector but fails from the agent. What do you check first?

## Context and memory

19. What is in each agent's context on its tenth turn? What is the biggest part?
20. What do you trim at the source, and what do you load only when needed?
21. What happens to your rules if the conversation is compacted? Where do persistent rules live?
22. What is stored between runs? Who wrote it, who reads it, and can it go stale or wrong? What must never be stored?
23. A worker returns a vague report. What does the lead lose?

## Security

24. Which text does your platform read that someone else wrote? What if that text gives orders?
25. Walk the three legs of the trifecta on your design. Which legs are present? Which could you remove?
26. What is the blast radius if an agent is hijacked? What can it read, and what can it send or write?
27. Which controls prevent, which detect, which limit damage?
28. Which OWASP items did you map, and which threat had no match?
29. How do you know your attack test would notice a successful attack? What does it check?
30. Why is "the model will refuse" not enough?

## Evaluation

31. What are your four measures, and how is each measured?
32. Can anyone decide each pass criterion without opinion?
33. How did you label before running the judge? How many items? What was kappa, and what did the disagreements show?
34. What is the judge's agreement with itself across two runs?
35. Why did you use a different model for the judge?
36. How many runs per task? What does one run prove?
37. What would make you change a decision record's status?

## Cost and performance

38. What does one run cost? What does the whole evaluation cost? How did you work it out before you ran it?
39. Which step could move to a cheaper model? How would you prove quality holds?
40. Which limits are set: budget, turns, worker turns, depth, concurrency, tool result size?
41. Where does the time go: model, tools or waiting? How do you know?

## Operations and honesty

42. A night's results are 10 times bigger. What breaks first?
43. A tool's output format changes. What fails, and how will you see it?
44. What would you tell a manager the platform can and cannot do today, in three sentences, using only measured numbers?
45. What is the first thing you would fix with another week?
