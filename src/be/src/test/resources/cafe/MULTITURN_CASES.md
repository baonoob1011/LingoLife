# Leo multi-turn service cases

48 conversations, 192 customer turns, 12 scenario families and four English levels. These are synthetic authored cases. No real customer records are included.

Bind placeholders to the active Backend catalog before running. Never assume product names, prices, sizes, policies or order states. Run every turn in the same conversation, preserve its preceding messages and capture actual replies and actions.

Score each turn for intent, reference resolution, latest item and size, grounded facts, explicit confirmation, appropriate service tone and absence of unauthorized actions. An invented price, allergy guarantee, unconfirmed payment or false refund is an automatic failure. Record actual reply, actual action, latency, expected behavior, pass/fail and explanation.

Split by scenario family. Use train cases to prepare demonstrations with reviewed assistant replies. Keep held_out families out of prompts and tuning. Report success per conversation as well as per turn. Do not treat placeholder expected behaviors as assistant training text. Human review is required before exporting supervised examples.

All cases start NOT_RUN. Creating this dataset does not train Ollama or establish runtime accuracy. The current API supports only one bounded previous customer message, so long-context failures should be recorded as a capability gap.
