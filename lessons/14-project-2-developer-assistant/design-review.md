# Design review: questions a senior engineer would ask

This file has questions only. There are no answers. Answer them in writing.

Use it twice. Answer once before you start 14.2. Answer again after 14.3, and note what the build and the evaluation changed.

A good answer gives a fact, a number you measured, or a decision record. A weak answer says "it should" or "it might".

## Problem and scope

1. Who is the user of this assistant? Who is hurt if it is wrong?
2. What does a wrong review comment cost? What does a wrong code change cost? Why do those two costs lead to different safety frames?
3. What would make you turn this assistant off? Which number would tell you?
4. Why three jobs and not one? Which job would you ship first, and why?
5. What did you leave out of scope on purpose?

## Architecture: workflow or agent

6. For each step, can you write the steps down before you see the input? If yes, why is that step an agent?
7. Which rung of the ladder does each job sit on? What measured failure of the rung below made you climb?
8. Did you try one model call with the diff in the prompt? What did it score?
9. Is there any multi-agent design here? If yes, which of the four subagent benefits do you need? If no, what would make you add one?
10. Which parts run as plain code in the pipeline? Which parts does the model decide?
11. Where is the line between what the model decides and what your code decides? Draw it.
12. What happens when the review skips a pull request? Does the job go red, green or grey? How does a person know no review happened?

## Context and memory

13. What goes into the model on each run? What stays out?
14. What is the most the model can read in one run? What happens when a change is bigger than that?
15. Where do the house rules live? Who can change them? Can a pull request change the rules used on itself?
16. What does the assistant remember between runs? Why is that enough, or not enough?
17. What must never be stored in a log or a note?

## Security

18. What can a pull request author make the assistant read? What if that text holds instructions?
19. What is the worst thing an injected instruction could make the assistant do? Which control stops it? Which control is only a review and not a boundary?
20. Name the two permission layers in the pipeline. What does each one control?
21. Which tools does each job have? Why does it need each one? What did you remove?
22. How do you know a blocked action is blocked? What did you run to prove it?
23. A fork pull request arrives. What happens? Is any check green? Is that check safe to require on its own?
24. Which secrets exist? Where is each one stored? How would you find out one had leaked? What do you do first?
25. Your hook looks for the text of a bad command. How can a command pass the text match and still do the same harm?
26. Which calls skip your approval gate? Where do your must-always-hold rules live?

## Approvals and hooks

27. Who approves what, and where does that happen? Which approvals are in the pipeline and which are not?
28. What happens when nobody replies? Does the gate fail open or closed? How did you test it?
29. After a refusal, what stops the agent asking again?
30. What does the human see when asked to approve? Is it the exact command or only the tool name?
31. How many approval prompts does one run create? Could a person approve all of them while reading?
32. Does a hook of yours ever exit with code 1? What does that do?
33. A hook is slow or broken. What happens to every tool call?

## Cost and limits

34. List every limit on one run. Where is each one set? What can each one not protect against?
35. What is the worst-case cost of one pull request run? Of a week of pull requests? How did you work it out?
36. Two pull request updates arrive in a minute. What happens to the first run?
37. What would a runaway loop look like in the logs?
38. The budget cap is an estimate. How far below your real limit did you set it?

## Evaluation

39. Which defects did you plant? How did you decide the right answer for each, and when did you write it down?
40. How do you measure false alarms? Why does a review that flags everything score badly?
41. How many trials per task? What does your number of trials let you claim, and what does it not?
42. What is your pass criterion for the whole assistant? Where did that number come from?
43. A task fails in every trial. Is the agent weak or is the task or grader broken? How do you check?
44. Does the evaluated agent match the one in the pipeline? Which prompt and tool list does each use? Are they the same file?
45. What does your harness not measure? (For example, the pipeline wiring.)
46. How do your numbers compare with the simpler design you rejected?

## Operations and failure

47. A run fails halfway. What does the team see? What does the assistant leave behind?
48. How would you debug a review comment that looks wrong? What do you have to look at?
49. A model update changes behaviour. How would you find out before the team does?
50. Which parts of the lessons did you have to verify yourself because the lessons said "not verified"? What did you find?

## Documentation

51. Can a new engineer read your README and run the project in one sitting?
52. Which of your decision records are still "proposed"? What evidence will move each one to "accepted" or "superseded"?
53. Which numbers in your README did you measure, and which are targets? Are they marked differently?
54. What would you tell a teammate to copy from this project? What would you tell them not to copy?
