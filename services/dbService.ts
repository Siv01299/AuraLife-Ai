import { User } from '../types';

const DB_KEY = 'aura_users_db';
const SESSION_KEY = 'aura_active_session';

/**
 * Mock Database Service
 * simulating a backend database using LocalStorage for persistence.
 */

export const dbService = {
  /**
   * Fetch all users from the "Database"
   */
  getUsers: (): User[] => {
    const usersJson = localStorage.getItem(DB_KEY);
    return usersJson ? JSON.parse(usersJson) : [];
  },

  /**
   * Save the user list back to the "Database"
   */
  saveUsers: (users: User[]) => {
    localStorage.setItem(DB_KEY, JSON.stringify(users));
  },

  /**
   * Register a new user
   * Returns the created user or throws an error if email exists
   */
  registerUser: (user: User): User => {
    const users = dbService.getUsers();
    
    if (users.some(u => u.email === user.email)) {
      throw new Error("User with this email already exists.");
    }

    users.push(user);
    dbService.saveUsers(users);
    return user;
  },

  /**
   * Authenticate a user
   * Returns the user if credentials match, null otherwise
   */
  loginUser: (email: string, password: string): User | null => {
    const users = dbService.getUsers();
    const user = users.find(u => u.email === email && u.password === password);
    return user || null;
  },

  /**
   * Set the active session (Remember Me)
   */
  setSession: (user: User) => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  },

  /**
   * Get the active session on app load
   */
  getSession: (): User | null => {
    const sessionJson = localStorage.getItem(SESSION_KEY);
    return sessionJson ? JSON.parse(sessionJson) : null;
  },

  /**
   * Clear the active session (Logout)
   */
  clearSession: () => {
    localStorage.removeItem(SESSION_KEY);
  },

  /**
   * Get total user count for Analytics
   */
  getUserCount: (): number => {
    return dbService.getUsers().length;
  }
};
