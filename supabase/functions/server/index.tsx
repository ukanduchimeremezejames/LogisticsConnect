import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";
import * as kv from "./kv_store.tsx";

const app = new Hono();

// Helper to create Supabase client
const getSupabaseClient = (serviceRole = false) => {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    serviceRole
      ? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
      : Deno.env.get("SUPABASE_ANON_KEY")!
  );
};

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Health check endpoint
app.get("/make-server-73b64ebc/health", (c) => {
  return c.json({ status: "ok" });
});

// ============ AUTHENTICATION ROUTES ============

// Sign up new agent
app.post("/make-server-73b64ebc/auth/signup", async (c) => {
  try {
    const { email, password, name, businessName } = await c.req.json();

    const supabase = getSupabaseClient(true);

    // Create user with auto-confirmed email
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { name },
      email_confirm: true, // Auto-confirm since no email server configured
    });

    if (authError) {
      console.log(`Signup error during user creation: ${authError.message}`);
      return c.json({ error: authError.message }, 400);
    }

    console.log(`User created successfully: ${authData.user.id}`);
    return c.json({
      message: "Account created successfully. Please sign in.",
      userId: authData.user.id
    });
  } catch (error) {
    console.log(`Unexpected error during signup: ${error.message}`);
    return c.json({ error: error.message }, 500);
  }
});

// Sign in
app.post("/make-server-73b64ebc/auth/signin", async (c) => {
  try {
    const { email, password } = await c.req.json();

    const supabase = getSupabaseClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      console.log(`Sign in error: ${error.message}`);
      return c.json({ error: error.message }, 401);
    }

    console.log(`User signed in successfully: ${data.user.id}`);
    return c.json({
      accessToken: data.session.access_token,
      user: data.user
    });
  } catch (error) {
    console.log(`Unexpected error during signin: ${error.message}`);
    return c.json({ error: error.message }, 500);
  }
});

// Get current session
app.get("/make-server-73b64ebc/auth/session", async (c) => {
  try {
    const accessToken = c.req.header("Authorization")?.split(" ")[1];

    if (!accessToken) {
      return c.json({ error: "No access token provided" }, 401);
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase.auth.getUser(accessToken);

    if (error || !data.user) {
      console.log(`Session check error: ${error?.message || 'No user found'}`);
      return c.json({ error: "Invalid session" }, 401);
    }

    return c.json({ user: data.user });
  } catch (error) {
    console.log(`Unexpected error during session check: ${error.message}`);
    return c.json({ error: error.message }, 500);
  }
});

// Sign out
app.post("/make-server-73b64ebc/auth/signout", async (c) => {
  try {
    const accessToken = c.req.header("Authorization")?.split(" ")[1];

    if (!accessToken) {
      return c.json({ error: "No access token provided" }, 401);
    }

    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.log(`Sign out error: ${error.message}`);
      return c.json({ error: error.message }, 400);
    }

    return c.json({ message: "Signed out successfully" });
  } catch (error) {
    console.log(`Unexpected error during signout: ${error.message}`);
    return c.json({ error: error.message }, 500);
  }
});

// ============ AGENT ROUTES ============

// Get active agents (with optional filters)
app.get("/make-server-73b64ebc/agents", async (c) => {
  try {
    const city = c.req.query("city");
    const state = c.req.query("state");
    const service = c.req.query("service");

    const supabase = getSupabaseClient(true);

    // Get all active agents (those with valid payments)
    const now = new Date().toISOString();
    const { data: payments, error: paymentsError } = await supabase
      .from("payments")
      .select("agent_id")
      .eq("status", "completed")
      .gt("expires_at", now);

    if (paymentsError) {
      console.log(`Error fetching active payments: ${paymentsError.message}`);
      return c.json({ error: paymentsError.message }, 500);
    }

    const activeAgentIds = payments.map(p => p.agent_id);

    if (activeAgentIds.length === 0) {
      return c.json({ agents: [] });
    }

    // Build query for agents
    let query = supabase
      .from("agents")
      .select("*")
      .in("id", activeAgentIds);

    if (city) {
      query = query.ilike("location_city", city);
    }
    if (state) {
      query = query.ilike("location_state", state);
    }
    if (service) {
      query = query.contains("services", [service]);
    }

    const { data: agents, error: agentsError } = await query;

    if (agentsError) {
      console.log(`Error fetching agents: ${agentsError.message}`);
      return c.json({ error: agentsError.message }, 500);
    }

    // Get payment expiry for each agent
    const agentsWithExpiry = await Promise.all(
      agents.map(async (agent) => {
        const { data: payment } = await supabase
          .from("payments")
          .select("expires_at")
          .eq("agent_id", agent.id)
          .eq("status", "completed")
          .gt("expires_at", now)
          .order("expires_at", { ascending: false })
          .limit(1)
          .single();

        return {
          ...agent,
          expiresAt: payment?.expires_at
        };
      })
    );

    return c.json({ agents: agentsWithExpiry });
  } catch (error) {
    console.log(`Unexpected error fetching agents: ${error.message}`);
    return c.json({ error: error.message }, 500);
  }
});

// Get agent profile for logged-in user
app.get("/make-server-73b64ebc/agents/me", async (c) => {
  try {
    const accessToken = c.req.header("Authorization")?.split(" ")[1];

    if (!accessToken) {
      return c.json({ error: "Unauthorized - no access token" }, 401);
    }

    const supabase = getSupabaseClient(true);
    const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);

    if (authError || !user) {
      console.log(`Auth error in get agent profile: ${authError?.message || 'No user'}`);
      return c.json({ error: "Unauthorized" }, 401);
    }

    const { data: agent, error } = await supabase
      .from("agents")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      console.log(`Error fetching agent profile: ${error.message}`);
      return c.json({ error: error.message }, 500);
    }

    // Get latest payment status
    if (agent) {
      const now = new Date().toISOString();
      const { data: payment } = await supabase
        .from("payments")
        .select("*")
        .eq("agent_id", agent.id)
        .eq("status", "completed")
        .gt("expires_at", now)
        .order("expires_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      return c.json({
        agent: {
          ...agent,
          activePayment: payment
        }
      });
    }

    return c.json({ agent: null });
  } catch (error) {
    console.log(`Unexpected error fetching agent profile: ${error.message}`);
    return c.json({ error: error.message }, 500);
  }
});

// Create/Update agent profile
app.post("/make-server-73b64ebc/agents/profile", async (c) => {
  try {
    const accessToken = c.req.header("Authorization")?.split(" ")[1];

    if (!accessToken) {
      return c.json({ error: "Unauthorized - no access token" }, 401);
    }

    const supabase = getSupabaseClient(true);
    const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);

    if (authError || !user) {
      console.log(`Auth error in create/update profile: ${authError?.message || 'No user'}`);
      return c.json({ error: "Unauthorized" }, 401);
    }

    const profileData = await c.req.json();

    // Check if profile exists
    const { data: existingAgent } = await supabase
      .from("agents")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    let result;
    if (existingAgent) {
      // Update existing profile
      const { data, error } = await supabase
        .from("agents")
        .update({
          ...profileData,
          updated_at: new Date().toISOString()
        })
        .eq("user_id", user.id)
        .select()
        .single();

      if (error) {
        console.log(`Error updating agent profile: ${error.message}`);
        return c.json({ error: error.message }, 500);
      }
      result = data;
    } else {
      // Create new profile
      const { data, error } = await supabase
        .from("agents")
        .insert({
          ...profileData,
          user_id: user.id
        })
        .select()
        .single();

      if (error) {
        console.log(`Error creating agent profile: ${error.message}`);
        return c.json({ error: error.message }, 500);
      }
      result = data;
    }

    return c.json({ agent: result });
  } catch (error) {
    console.log(`Unexpected error saving agent profile: ${error.message}`);
    return c.json({ error: error.message }, 500);
  }
});

// ============ PAYMENT ROUTES ============

// Initialize payment with Paystack
app.post("/make-server-73b64ebc/payments/initialize", async (c) => {
  try {
    const accessToken = c.req.header("Authorization")?.split(" ")[1];

    if (!accessToken) {
      return c.json({ error: "Unauthorized - no access token" }, 401);
    }

    const supabase = getSupabaseClient(true);
    const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);

    if (authError || !user) {
      console.log(`Auth error in payment initialization: ${authError?.message || 'No user'}`);
      return c.json({ error: "Unauthorized" }, 401);
    }

    // Get agent profile
    const { data: agent, error: agentError } = await supabase
      .from("agents")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (agentError || !agent) {
      console.log(`Agent profile not found for payment: ${agentError?.message || 'No agent'}`);
      return c.json({ error: "Please complete your agent profile first" }, 400);
    }

    const { email, amount } = await c.req.json();

    // Initialize Paystack payment
    const paystackSecretKey = Deno.env.get("PAYSTACK_SECRET_KEY");

    if (!paystackSecretKey) {
      console.log("Paystack secret key not configured");
      return c.json({ error: "Payment system not configured" }, 500);
    }

    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        amount: amount * 100, // Paystack expects amount in kobo (cents)
        currency: "NGN",
        metadata: {
          agent_id: agent.id,
          user_id: user.id,
        },
      }),
    });

    const data = await response.json();

    if (!response.ok || !data.status) {
      console.log(`Paystack initialization error: ${data.message}`);
      return c.json({ error: data.message || "Payment initialization failed" }, 400);
    }

    // Create pending payment record
    const { error: paymentError } = await supabase
      .from("payments")
      .insert({
        agent_id: agent.id,
        amount: amount,
        currency: "NGN",
        payment_provider: "paystack",
        payment_id: data.data.reference,
        status: "pending",
      });

    if (paymentError) {
      console.log(`Error creating payment record: ${paymentError.message}`);
      return c.json({ error: paymentError.message }, 500);
    }

    return c.json({
      authorizationUrl: data.data.authorization_url,
      reference: data.data.reference,
    });
  } catch (error) {
    console.log(`Unexpected error initializing payment: ${error.message}`);
    return c.json({ error: error.message }, 500);
  }
});

// Verify payment
app.post("/make-server-73b64ebc/payments/verify", async (c) => {
  try {
    const accessToken = c.req.header("Authorization")?.split(" ")[1];

    if (!accessToken) {
      return c.json({ error: "Unauthorized - no access token" }, 401);
    }

    const supabase = getSupabaseClient(true);
    const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);

    if (authError || !user) {
      console.log(`Auth error in payment verification: ${authError?.message || 'No user'}`);
      return c.json({ error: "Unauthorized" }, 401);
    }

    const { reference } = await c.req.json();

    // Verify with Paystack
    const paystackSecretKey = Deno.env.get("PAYSTACK_SECRET_KEY");

    const response = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
      },
    });

    const data = await response.json();

    if (!response.ok || !data.status || data.data.status !== "success") {
      console.log(`Payment verification failed: ${data.message || 'Payment not successful'}`);
      return c.json({ error: "Payment verification failed" }, 400);
    }

    // Update payment record
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours from now

    const { error: updateError } = await supabase
      .from("payments")
      .update({
        status: "completed",
        activated_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
      })
      .eq("payment_id", reference);

    if (updateError) {
      console.log(`Error updating payment status: ${updateError.message}`);
      return c.json({ error: updateError.message }, 500);
    }

    return c.json({
      message: "Payment successful! Your profile is now visible for 24 hours.",
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error) {
    console.log(`Unexpected error verifying payment: ${error.message}`);
    return c.json({ error: error.message }, 500);
  }
});

// Get payment status for current agent
app.get("/make-server-73b64ebc/payments/status", async (c) => {
  try {
    const accessToken = c.req.header("Authorization")?.split(" ")[1];

    if (!accessToken) {
      return c.json({ error: "Unauthorized - no access token" }, 401);
    }

    const supabase = getSupabaseClient(true);
    const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);

    if (authError || !user) {
      console.log(`Auth error in payment status check: ${authError?.message || 'No user'}`);
      return c.json({ error: "Unauthorized" }, 401);
    }

    // Get agent profile
    const { data: agent } = await supabase
      .from("agents")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!agent) {
      return c.json({ activePayment: null, paymentHistory: [] });
    }

    // Get active payment
    const now = new Date().toISOString();
    const { data: activePayment } = await supabase
      .from("payments")
      .select("*")
      .eq("agent_id", agent.id)
      .eq("status", "completed")
      .gt("expires_at", now)
      .order("expires_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // Get payment history
    const { data: paymentHistory } = await supabase
      .from("payments")
      .select("*")
      .eq("agent_id", agent.id)
      .order("created_at", { ascending: false })
      .limit(10);

    return c.json({
      activePayment,
      paymentHistory: paymentHistory || [],
    });
  } catch (error) {
    console.log(`Unexpected error fetching payment status: ${error.message}`);
    return c.json({ error: error.message }, 500);
  }
});

// ============ ADMIN ROUTES ============

// Get all agents (admin only - basic implementation)
app.get("/make-server-73b64ebc/admin/agents", async (c) => {
  try {
    const accessToken = c.req.header("Authorization")?.split(" ")[1];

    if (!accessToken) {
      return c.json({ error: "Unauthorized - no access token" }, 401);
    }

    const supabase = getSupabaseClient(true);
    const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);

    if (authError || !user) {
      console.log(`Auth error in admin agents list: ${authError?.message || 'No user'}`);
      return c.json({ error: "Unauthorized" }, 401);
    }

    // TODO: Add proper admin role check
    // For now, any authenticated user can access (update with proper admin check)

    const { data: agents, error } = await supabase
      .from("agents")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.log(`Error fetching all agents: ${error.message}`);
      return c.json({ error: error.message }, 500);
    }

    // Get payment status for each agent
    const now = new Date().toISOString();
    const agentsWithStatus = await Promise.all(
      agents.map(async (agent) => {
        const { data: activePayment } = await supabase
          .from("payments")
          .select("*")
          .eq("agent_id", agent.id)
          .eq("status", "completed")
          .gt("expires_at", now)
          .order("expires_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        return {
          ...agent,
          isActive: !!activePayment,
          activePayment,
        };
      })
    );

    return c.json({ agents: agentsWithStatus });
  } catch (error) {
    console.log(`Unexpected error fetching admin agents: ${error.message}`);
    return c.json({ error: error.message }, 500);
  }
});

// Update agent verification status (admin only)
app.post("/make-server-73b64ebc/admin/agents/:id/verify", async (c) => {
  try {
    const accessToken = c.req.header("Authorization")?.split(" ")[1];

    if (!accessToken) {
      return c.json({ error: "Unauthorized - no access token" }, 401);
    }

    const supabase = getSupabaseClient(true);
    const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);

    if (authError || !user) {
      console.log(`Auth error in admin verification: ${authError?.message || 'No user'}`);
      return c.json({ error: "Unauthorized" }, 401);
    }

    const agentId = c.req.param("id");
    const { isVerified } = await c.req.json();

    const { data, error } = await supabase
      .from("agents")
      .update({ is_verified: isVerified })
      .eq("id", agentId)
      .select()
      .single();

    if (error) {
      console.log(`Error updating agent verification: ${error.message}`);
      return c.json({ error: error.message }, 500);
    }

    return c.json({ agent: data });
  } catch (error) {
    console.log(`Unexpected error updating verification: ${error.message}`);
    return c.json({ error: error.message }, 500);
  }
});

Deno.serve(app.fetch);