import { render, screen } from '@testing-library/react';
import { SkillsMarketplacePage } from './SkillsMarketplacePage';
import { fallbackSkills } from '../../skills';

jest.mock('../../skills', () => {
  const actual = jest.requireActual('../../skills');
  return {
    ...actual,
    fetchSkills: jest.fn().mockResolvedValue(actual.fallbackSkills),
  };
});

describe('SkillsMarketplacePage', () => {
  it('renders a card for every marketplace skill', async () => {
    render(<SkillsMarketplacePage />);
    expect(await screen.findByText('Skills Marketplace')).toBeInTheDocument();
    for (const skill of fallbackSkills) {
      expect(await screen.findByText(skill.name)).toBeInTheDocument();
    }
    expect(screen.getAllByText('Copy install command')).toHaveLength(
      fallbackSkills.length,
    );
    expect(screen.getAllByText('Install (download zip)')).toHaveLength(
      fallbackSkills.length,
    );
    expect(
      screen.getAllByText('npx skills add https://backstage.io/'),
    ).toHaveLength(fallbackSkills.length);
  });
});
