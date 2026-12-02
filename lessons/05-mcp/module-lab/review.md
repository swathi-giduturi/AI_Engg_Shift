# Review — Lab 5 (2026-11)

- Status: PASS with minor items
- Rounds: 1
- Open items: 4 (Blockers: 0)

## Open items

1. [Should fix] lessons/05-mcp/module-lab/solution.md: In section 2, test_server.py, test_missing_resource_is_refused uses pytest.raises(Exception). That test also passes if read_resource does not exist (AttributeError) or the call fails for some unrelated reason. Lab milestone 2 asks for the -32602 code (5.4 resources fact 26), so the test does not prove what it says it proves. FIX: Catch the SDK's error type, or at least check that the exception text or code contains -32602. Add a note telling the learner to confirm the test fails if ResourceNotFoundError is replaced by a plain ValueError, which gives -32603.
2. [Should fix] lessons/05-mcp/module-lab/solution.md: In section 2, test_limit_out_of_range_is_rejected asserts result.is_error while using Client(mcp, raise_exceptions=True). Milestone 1 check 3 has the learner record whether limit 500 gives a tool error or a protocol error. If it is a protocol error, the call raises and this reference test fails, which contradicts the lab's instruction to observe rather than predict. FIX: Add a comment telling the learner to write the assertion to match what they recorded in NOTES.md, for example pytest.raises if it was a protocol error. Or show both forms.
3. [Minor] lessons/05-mcp/module-lab/solution.md: In section 2, server.py hard-codes RESOURCE = "http://127.0.0.1:8000/mcp", and test_http_auth.py hard-codes port 8000. Lab milestone 5 check 2 says "Use the port your server prints at start-up". If the learner changes the port, the audience check (validate_token_resource=True) rejects every token, and nothing tells them why. FIX: Add one line: if you change the port, change RESOURCE to match, because the audience check compares AccessToken.resource with resource_server_url (5.6 fact 24 and the run/authorization page).
4. [Minor] lessons/05-mcp/module-lab/solution.md: conftest.py uses os.environ.setdefault for TICKETS_DEMO_TOKEN. If the learner's shell already has their own demo token set, the in-memory tests run with it instead of the obvious fake. This is harmless but does not match milestone 6 requirement 1, which says the conftest sets a fake token. FIX: Use os.environ["TICKETS_DEMO_TOKEN"] = "test-token-not-real" so the tests always use the fake token.

## Builder notes

Lab 5 is written in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/module-lab/: README.md, lab.md, starter.md, solution.md, rubric.md. I did not run any code.

- **GAP_ANALYSIS Step 6 extension:** notifications and Streamable HTTP are included as milestones 3 and 5.
- **Sampling:** left out on purpose, because the 5.8 lesson says it is deprecated.
- **Fallback starters:** the starters cover 5.3, 5.4, 5.5 and the 2.2 loop.
- **Cost:** milestones 1 to 7 are free. Milestone 8 (Claude through the client) is optional and warns of paid calls.
- **Unconfirmed in the lessons:** the client method names for reading a resource and getting a prompt, and whether `ResourceNotFoundError` takes a plain message. Both are flagged in the files.
