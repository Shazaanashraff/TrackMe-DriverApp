import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import SetUpJourneyCard from '../SetUpJourneyCard';

describe('SetUpJourneyCard', () => {
  it('names the journey that is missing and what it is', () => {
    const { getByText } = render(<SetUpJourneyCard journey="DROP" loading={false} onSetUp={jest.fn()} />);
    expect(getByText('Drop journey is not set up yet')).toBeTruthy();
    expect(getByText(/School to home/)).toBeTruthy();
    expect(getByText('Set up Drop journey')).toBeTruthy();
  });

  it('sets the journey up when tapped', () => {
    const onSetUp = jest.fn();
    const { getByTestId } = render(<SetUpJourneyCard journey="PICKUP" loading={false} onSetUp={onSetUp} />);
    fireEvent.press(getByTestId('setup-journey-button'));
    expect(onSetUp).toHaveBeenCalledTimes(1);
  });
});
