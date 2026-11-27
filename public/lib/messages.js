// Fixed wording from the requirements, section 5. Use as written so tests can assert on it.
export const MESSAGES = {
  E0: 'Search by name, job title, department, team or office.',
  E1: 'Enter a name, job title, department, team or office to search.',
  E2: 'Enter at least 2 characters.',
  E3: 'Search must be 50 characters or fewer.',
  E4: 'Use letters, numbers, spaces, hyphens, apostrophes or full stops only.',
  E5_HEADING: (query) => `No results for "${query}"`,
  E5_MESSAGE: 'Check the spelling, try fewer words, or search by department or job title instead.',
  E6: 'Showing the first 50 results. Add more words to narrow your search.',
  E7_HEADING: 'Search is unavailable',
  E7_MESSAGE: "We couldn't load the staff directory. Please try again in a few minutes.",
  E8_HEADING: 'Profile not available',
  E8_MESSAGE: 'This person is no longer listed in the directory.',
  V10: 'Too many searches. Please wait a moment and try again.',
};

export const countMessage = (n) => (n === 1 ? '1 person found' : `${n} people found`);
