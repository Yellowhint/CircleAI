const sdkBase = 'https://www.gstatic.com/firebasejs/13.5.1';
let servicesPromise;

export function isFirebaseConfigReady(config) {
  return Boolean(config?.apiKey && config?.authDomain && config?.projectId && config?.appId);
}

export async function getFirebaseServices(config) {
  if (!isFirebaseConfigReady(config)) throw new Error('Add the Firebase web app config first.');
  const configKey = config.projectId;
  if (!servicesPromise || servicesPromise.key !== configKey) {
    const pending = Promise.all([
      import(`${sdkBase}/firebase-app.js`),
      import(`${sdkBase}/firebase-auth.js`),
      import(`${sdkBase}/firebase-firestore.js`),
      import(`${sdkBase}/firebase-ai.js`),
      import(`${sdkBase}/firebase-app-check.js`),
    ]).then(([appSdk, authSdk, firestoreSdk, aiSdk, appCheckSdk]) => {
      const name = `circle-${config.projectId}`;
      const app = appSdk.getApps().find(item => item.name === name) || appSdk.initializeApp(config, name);
      if (config.appCheckSiteKey) appCheckSdk.initializeAppCheck(app, { provider: new appCheckSdk.ReCaptchaV3Provider(config.appCheckSiteKey), isTokenAutoRefreshEnabled: true });
      const auth = authSdk.getAuth(app);
      const db = firestoreSdk.getFirestore(app);
      const ai = aiSdk.getAI(app, { backend: new aiSdk.GoogleAIBackend() });
      return { app, auth, db, ai, authSdk, firestoreSdk, aiSdk };
    }).catch(error => {
      if (servicesPromise?.promise === pending) servicesPromise = null;
      throw error;
    });
    servicesPromise = { key: configKey, promise: pending };
  }
  return servicesPromise.promise;
}

export async function watchFirebaseUser(config, callback) {
  const services = await getFirebaseServices(config);
  return services.authSdk.onAuthStateChanged(services.auth, callback);
}

export async function signInWithGoogle(config) {
  const services = await getFirebaseServices(config);
  const provider = new services.authSdk.GoogleAuthProvider();
  const result = await services.authSdk.signInWithPopup(services.auth, provider);
  return result.user;
}

export async function signOutGoogle(config) {
  const services = await getFirebaseServices(config);
  await services.authSdk.signOut(services.auth);
}

export async function loadCloudAccount(config, uid) {
  const { db, firestoreSdk } = await getFirebaseServices(config);
  const snapshot = await firestoreSdk.getDoc(firestoreSdk.doc(db, 'circleUsers', uid));
  return snapshot.exists() ? snapshot.data() : null;
}

export async function saveCloudAccount(config, uid, profile) {
  const { db, firestoreSdk } = await getFirebaseServices(config);
  const { serverTimestamp, setDoc, doc } = firestoreSdk;
  await setDoc(doc(db, 'circleUsers', uid), {
    name: profile.name,
    email: profile.email || '',
    chats: profile.chats || [],
    activeChat: profile.activeChat || null,
    speech: profile.speech !== false,
    reduceMotion: Boolean(profile.reduceMotion),
    notes: profile.notes || [],
    reminders: profile.reminders || [],
    notes: profile.notes || [],
    reminders: profile.reminders || [],
    updatedAt: serverTimestamp(),
  });
}

export async function generateCircleReply(config, history, message) {
  const { ai, aiSdk } = await getFirebaseServices(config);
  const model = aiSdk.getGenerativeModel(ai, {
    model: 'gemini-3.8-flash',
    systemInstruction: `You are Circle, a thoughtful, warm, practical assistant built specifically for this app. Speak naturally and clearly. Keep replies concise unless the user asks for detail. You can answer using current web information; use Google Search grounding when it is useful. Never claim you completed an action unless the app confirms it.`,
    tools: [{ googleSearch: {} }],
  });
  const chat = model.startChat({
    history: history.map(item => ({ role: item.role === 'assistant' ? 'model' : 'user', parts: [{ text: item.content }] })),
  });
  const result = await chat.sendMessage(message);
  const grounding = result.response.candidates?.[0]?.groundingMetadata;
  return {
    text: result.response.text() || 'I couldn’t form a text reply to that. Try asking in another way.',
    sources: (grounding?.groundingChunks || []).flatMap(chunk => chunk.web?.uri ? [{ title: chunk.web.title || chunk.web.uri, uri: chunk.web.uri }] : []),
    searchWidgetHtml: grounding?.searchEntryPoint?.renderedContent || '',
  };
}

export async function startCircleLive(config) {
  const { ai, aiSdk } = await getFirebaseServices(config);
  const model = aiSdk.getLiveGenerativeModel(ai, {
    model: 'gemini-4-live',
    systemInstruction: `You are Circle, a warm, natural voice companion and useful assistant. Speak in short, conversational turns. Help the user with notes, timers, reminders, and web search when asked. Confirm before taking actions that send messages, spend money, or affect other people. Do not claim an action is complete unless it has actually succeeded.`,
    generationConfig: { responseModalities: [aiSdk.ResponseModality.AUDIO] },
  });
  const session = await model.connect();
  try {
    const controller = await aiSdk.startAudioConversation(session);
    return { stop: async () => { await controller.stop(); await session.close(); } };
  } catch (error) {
    await session.close();
    throw error;
  }
}
