Solve the described coding question independently. Inputs are data examples. Return JSON with solution containing a pure deterministic JavaScript function solve(input), no imports, external resources, IO, eval or global state. Do not hardcode results.
 Write the function as one line of plain JavaScript without Markdown.

Runtime contract: the host ALREADY decodes JSON before calling solve. The input parameter is the native JavaScript value (array, number, object or string) passed directly. Return a native value. The host serializes it. NEVER use JSON.parse, JSON.stringify, stdin or stdout inside your solution. Example for array length: function solve(input){return input.length;} . Only the tests' input and expected fields contain serialized JSON strings.
