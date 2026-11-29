import { render, screen } from '@testing-library/react';
import { TestApiProvider } from '@backstage/test-utils';
import { fetchApiRef } from '@backstage/frontend-plugin-api';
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
    render(
      <TestApiProvider apis={[[fetchApiRef, { fetch: jest.fn() }]]}>
        <SkillsMarketplacePage />
      </TestApiProvider>,
    );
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
