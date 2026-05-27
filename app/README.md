## Get started in 3 simple steps

1. Configure your Frontegg application (if using your own account) -

- Go to Frontegg Portal
- Get your application ID from [ENVIRONMENT] → Applications
- Get your Frontegg domain from the Frontegg Portal → [ENVIRONMENT] → Keys & domains
- This sample runs on [http://localhost:5173](http://localhost:5173). If your application uses a different port, make sure to add [http://localhost:5173](http://localhost:5173) under → [ENVIRONMENT] → Authentication → Login method → Redirect URLs
- This sample runs on [http://localhost:5173](http://localhost:5173). You may need to add [http://localhost:5173](http://localhost:5173) under → [ENVIRONMENT] → Keys & domains → Allowed origins
- Update your application's credentials under `main.tsx -> contextOptions`

2. Install dependencies -
   Run the following command:

```bash
npm install
```

3. Run the application -
   To start the application, run:

```bash
npm run dev
```

The app will be available at [http://localhost:5173](http://localhost:5173).
