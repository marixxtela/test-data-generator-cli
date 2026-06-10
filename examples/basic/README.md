# Basic example

The smallest useful setup. Generates a JSON file of users from the command
line, without touching a database. Good for the case where you just need
fixtures to feed into an HTTP mock.

```bash
cd examples/basic
npm install
npm run generate
```

Look at `output/users.json` to see the result. Re-run with `npm run generate`
and the file is rebuilt with the same data because `--seed 42` is set.
