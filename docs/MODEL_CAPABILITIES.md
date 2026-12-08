# Model capabilities

Discovery results are account-specific. Record provider, API version, canonical model ID, display name, lifecycle when known, available context/output bounds, supported input types, structured output, tools and provider-specific parameter constraints. Include source, verification time and registry version. Represent unsupported and unknown separately.

| Control | OpenAI | Anthropic |
| --- | --- | --- |
| Discovery | Official Models API for account-visible IDs. Use official model docs and a versioned capability registry for settings. | Official Models API with pagination. Use returned capability and lifecycle metadata where available and official docs for setting interactions. |
| Generation | Responses API. Extract application output and usage through the adapter. | Messages API. Normalize content blocks, stop reason and usage. |
| Provider default | Omit optional reasoning controls. | Omit optional thinking and effort controls as permitted by the model. |
| Effort | Send `reasoning.effort` only for documented values on the exact model and request mode. | Send supported `output_config.effort` values only where compatible with current thinking mode and API version. |
| Thinking | Display None only when that effort is supported. | Send adaptive or explicit disabled thinking only when supported. Send legacy enabled thinking and a compatible `budget_tokens` only for eligible models. |
| Sampling and limits | Validate temperature, top P, context and max output against the model and reasoning configuration. | Validate sampling restrictions, max tokens and thinking budget together. |
| Images and tools | Enable approved actions after validating the capability and request format. | Enable approved actions after validating the capability and request format. |

Expose capabilities through an admin API. Render only available controls, including model-dependent None, Minimal, Low, Medium, High, Extra High and Maximum where their provider-specific settings map exactly. Keep timeout, retries, spend and context limits application-side. Validate fields and incompatible combinations server-side even if the UI hides them.

Cache discovery with a last-known-good snapshot and a staleness marker. Refresh atomically. Discover and filter conversational models without relying on a hardcoded picker. For a manual ID, resolve it using provider lookup where available and verify the required text, structured or image capabilities with current documentation and a bounded synthetic probe under the connected credential. Unknown optional flags stay unavailable. Expired probes, retired models and incompatible or inaccessible configurations cannot be newly activated. Bind validation to credential version, exact settings and capability version. Flag retired/deprecated or failed active routes and use eligible fallback or manual operation according to routing rules.

References [OpenAI Models API](https://developers.openai.com/api/reference/python/resources/models/methods/list), [OpenAI reasoning](https://developers.openai.com/api/docs/guides/reasoning), [Claude Models API](https://platform.claude.com/docs/en/api/models/list), [Claude adaptive thinking](https://platform.claude.com/docs/en/build-with-claude/adaptive-thinking), and [Claude legacy extended thinking](https://platform.claude.com/docs/en/build-with-claude/extended-thinking).
