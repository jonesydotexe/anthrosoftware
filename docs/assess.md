# assess · DEV prototype

With Python 3.11 or later, run from the checkout. Only the standard library is required.

```sh
printf '%s\n' '{"observations":[10,null,15],"criteria":{"min":10,"max":15}}' |
  python3 anthro assess evaluate
```

Expected output is `{"findings":{"status":"unknown"},"evidence_gaps":[1]}`. The two observed values meet the inclusive bounds. The second reading is missing.

Each [stream record](cli.md) contains one observations array in a single unit. Use JSON numbers or null. Each number must have magnitude below 10^18 and at most 12 decimal places after applying any exponent. For identify and evaluate supply a criteria object containing min, max or both. Other operations validate any supplied limits but summarise the full sample.

| Operation | Findings |
| --- | --- |
| observe | Total and available reading counts |
| identify | Zero-based indices outside the limits |
| measure | Minimum and maximum available values |
| estimate | Arithmetic mean of available values, rounded to 28 significant digits |
| evaluate | Fail for any violation, otherwise unknown for empty or incomplete data, otherwise pass |

Every result includes zero-based missing positions in `evidence_gaps`. Measurement and mean values are decimal strings, or null when no readings are available. No missing reading is imputed. An empty array has no positions to list.

A failed criterion is a valid result with exit 0. Malformed readings and reversed limits stop the stream with exit 3. Run `python3 tests/assess.py` for the application checks.
