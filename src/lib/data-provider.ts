import { portfolioData } from './data';
import {
  Profile,
  ExperienceItem,
  ProjectItem,
  SkillGroup,
  Education,
  Award,
  WritingItem,
} from './types';

/**
 * DATA SOURCE SWITCH
 * Set NEXT_PUBLIC_USE_FIREBASE=true in env AND provide valid Firebase
 * config to read from Firestore instead of static data. Every function
 * falls back to static data if Firebase isn't configured or a read fails.
 *
 * The Firebase SDK is loaded with a dynamic import only when the switch is on,
 * so the default static build never downloads Firestore (~650 KB of JS).
 *
 * Expected Firestore shape:
 *   profile/main       -> Profile
 *   experiences/{id}   -> ExperienceItem  (order by `order` asc)
 *   projects/{id}      -> ProjectItem     (order by `order` asc)
 *   skills/{id}        -> SkillGroup
 *   education/{id}     -> Education
 *   awards/{id}        -> Award
 *   writing/{id}       -> WritingItem     (order by `order` asc)
 */
const USE_FIREBASE =
  process.env.NEXT_PUBLIC_USE_FIREBASE === 'true' &&
  Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY && process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);

type CollectionOptions = { ordered?: boolean; withId?: boolean };

/** Reads a Firestore collection, or returns null so callers fall back to static data. */
async function readCollection<T>(name: string, { ordered = false, withId = false }: CollectionOptions = {}): Promise<T[] | null> {
  if (!USE_FIREBASE) return null;
  try {
    const [{ getDb }, { collection, getDocs, orderBy, query }] = await Promise.all([
      import('./firebase'),
      import('firebase/firestore'),
    ]);
    const db = getDb();
    if (!db) return null;
    const ref = collection(db, name);
    const snap = await getDocs(ordered ? query(ref, orderBy('order', 'asc')) : ref);
    if (snap.empty) return null;
    return snap.docs.map((d) => (withId ? { id: d.id, ...d.data() } : d.data()) as T);
  } catch (err) {
    console.error(`Falling back to static ${name}:`, err);
    return null;
  }
}

export async function getProfile(): Promise<Profile> {
  if (USE_FIREBASE) {
    try {
      const [{ getDb }, { doc, getDoc }] = await Promise.all([import('./firebase'), import('firebase/firestore')]);
      const db = getDb();
      if (db) {
        const snap = await getDoc(doc(db, 'profile', 'main'));
        if (snap.exists()) return snap.data() as Profile;
      }
    } catch (err) {
      console.error('Falling back to static profile:', err);
    }
  }
  return portfolioData.profile;
}

export async function getExperiences(): Promise<ExperienceItem[]> {
  return (await readCollection<ExperienceItem>('experiences', { ordered: true, withId: true })) ?? portfolioData.experiences;
}

export async function getProjects(): Promise<ProjectItem[]> {
  return (await readCollection<ProjectItem>('projects', { ordered: true, withId: true })) ?? portfolioData.projects;
}

export async function getSkills(): Promise<SkillGroup[]> {
  return (await readCollection<SkillGroup>('skills')) ?? portfolioData.skills;
}

export async function getEducation(): Promise<Education[]> {
  return (await readCollection<Education>('education')) ?? portfolioData.education;
}

export async function getAwards(): Promise<Award[]> {
  return (await readCollection<Award>('awards')) ?? portfolioData.awards;
}

export async function getWriting(): Promise<WritingItem[]> {
  return (await readCollection<WritingItem>('writing', { ordered: true, withId: true })) ?? portfolioData.writing;
}
