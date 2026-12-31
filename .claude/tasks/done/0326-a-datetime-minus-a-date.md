# A Datetime minus a Date is a Duration

`subscription.proration` of ofi.dev counts the days left in a month:
`inDays(startOfDay(endOfMonth(start)) - start) + 1`. The first is a Datetime,
always at midnight, and `start` is a Date of the input. The checker refused it
("No signature of operator '-' accepts sub(Datetime, Date)"), and the compiled
code answered it, right, where the types were not known.

`Date - Date` and `Datetime - Datetime` answer a Duration already. The mixed
pair does too now, both ways: a Date is the midnight it starts at. The helpers
did it before; what was missing is the two signatures.

## Seen red

The 5 lines of `stdlib/datetime/difference-with-a-date` compiled on none of the
four targets. The 3 of `difference-with-a-date-dynamic` were green already on
JavaScript, Ruby and Python: the two paths had diverged.
