import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import JourneyPicker from '../JourneyPicker';

describe('JourneyPicker', () => {
  const onSelect = jest.fn();
  beforeEach(() => jest.clearAllMocks());

  it('offers Pickup and Drop with what each one means', () => {
    const { getByTestId, getByText } = render(
      <JourneyPicker journeys={['PICKUP', 'DROP']} selected="PICKUP" onSelect={onSelect} locked={false} />
    );
    expect(getByTestId('journey-pickup')).toBeTruthy();
    expect(getByTestId('journey-drop')).toBeTruthy();
    expect(getByText('Home to school')).toBeTruthy();
    expect(getByText('School to home')).toBeTruthy();
  });

  it('marks the chosen journey as selected', () => {
    const { getByTestId } = render(
      <JourneyPicker journeys={['PICKUP', 'DROP']} selected="DROP" onSelect={onSelect} locked={false} />
    );
    expect(getByTestId('journey-drop').props.accessibilityState.selected).toBe(true);
    expect(getByTestId('journey-pickup').props.accessibilityState.selected).toBe(false);
  });

  it('reports the journey the driver taps', () => {
    const { getByTestId } = render(
      <JourneyPicker journeys={['PICKUP', 'DROP']} selected="PICKUP" onSelect={onSelect} locked={false} />
    );
    fireEvent.press(getByTestId('journey-drop'));
    expect(onSelect).toHaveBeenCalledWith('DROP');
  });

  it('ignores taps while on duty and says how to switch', () => {
    const { getByTestId } = render(
      <JourneyPicker journeys={['PICKUP', 'DROP']} selected="PICKUP" onSelect={onSelect} locked />
    );
    fireEvent.press(getByTestId('journey-drop'));
    expect(onSelect).not.toHaveBeenCalled();
    expect(getByTestId('journey-locked-hint')).toBeTruthy();
  });

  it('shows no lock hint while off duty', () => {
    const { queryByTestId } = render(
      <JourneyPicker journeys={['PICKUP', 'DROP']} selected="PICKUP" onSelect={onSelect} locked={false} />
    );
    expect(queryByTestId('journey-locked-hint')).toBeNull();
  });
});
