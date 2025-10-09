import assert from "node:assert";
import { describe, it } from "node:test";
import {
	Structa,
	StructaStatusState,
	isStructaStatusState,
	isMutableStatus,
	isImmutableStatus,
	isBuildingStatus,
	transitionToImmutable,
	transitionToMutable,
	transitionToBuilding,
	finalizeBuilding,
	cancelBuilding,
	stageChange,
	getEffectiveData,
	canMutate,
	isReadOnly,
} from "../../../src/index";

describe("Status-based Discriminated Union State Transitions", () => {
	describe("Type Guards", () => {
		it("should correctly identify valid status states", () => {
			const mutableState: StructaStatusState<{ count: number }> = {
				status: 'mutable',
				data: { count: 0 }
			};
			const immutableState: StructaStatusState<{ count: number }> = {
				status: 'immutable',
				data: { count: 0 } as any
			};
			const buildingState: StructaStatusState<{ count: number }> = {
				status: 'building',
				data: { count: 0 },
				changes: { count: 1 }
			};

			assert(isStructaStatusState(mutableState));
			assert(isStructaStatusState(immutableState));
			assert(isStructaStatusState(buildingState));
			assert(!isStructaStatusState({}));
			assert(!isStructaStatusState(null));
			assert(!isStructaStatusState({ status: 'invalid' }));
		});

		it("should correctly narrow status types", () => {
			const states: StructaStatusState<{ count: number }>[] = [
				{ status: 'mutable', data: { count: 0 } },
				{ status: 'immutable', data: { count: 1 } as any },
				{ status: 'building', data: { count: 2 }, changes: {} }
			];

			const mutableStates = states.filter(isMutableStatus);
			const immutableStates = states.filter(isImmutableStatus);
			const buildingStates = states.filter(isBuildingStatus);

			assert.strictEqual(mutableStates.length, 1);
			assert.strictEqual(immutableStates.length, 1);
			assert.strictEqual(buildingStates.length, 1);

			// TypeScript should know these are the correct types
			assert.strictEqual(mutableStates[0].data.count, 0);
			assert.strictEqual(immutableStates[0].data.count, 1);
			assert.strictEqual(buildingStates[0].data.count, 2);
			assert(buildingStates[0].changes);
		});
	});

	describe("Status Transitions", () => {
		it("should transition from mutable to immutable", () => {
			const mutableState: StructaStatusState<{ count: number }> = {
				status: 'mutable',
				data: { count: 5 }
			};

			const immutableState = transitionToImmutable(mutableState);

			assert(isImmutableStatus(immutableState));
			assert.strictEqual(immutableState.data.count, 5);
		});

		it("should not transition immutable states to immutable again", () => {
			const immutableState: StructaStatusState<{ count: number }> = {
				status: 'immutable',
				data: { count: 5 } as any
			};

			const result = transitionToImmutable(immutableState);

			// Should return the same state unchanged
			assert.strictEqual(result, immutableState);
			assert(isImmutableStatus(result));
		});

		it("should transition from immutable to mutable", () => {
			const immutableState: StructaStatusState<{ count: number }> = {
				status: 'immutable',
				data: { count: 5 } as any
			};

			const mutableState = transitionToMutable(immutableState);

			assert(isMutableStatus(mutableState));
			assert.strictEqual(mutableState.data.count, 5);
		});

		it("should not transition mutable states to mutable again", () => {
			const mutableState: StructaStatusState<{ count: number }> = {
				status: 'mutable',
				data: { count: 5 }
			};

			const result = transitionToMutable(mutableState);

			// Should return the same state unchanged
			assert.strictEqual(result, mutableState);
			assert(isMutableStatus(result));
		});

		it("should transition to building mode", () => {
			const mutableState: StructaStatusState<{ count: number }> = {
				status: 'mutable',
				data: { count: 5 }
			};

			const buildingState = transitionToBuilding(mutableState);

			assert(isBuildingStatus(buildingState));
			assert.strictEqual(buildingState.data.count, 5);
			assert.deepStrictEqual(buildingState.changes, {});
		});

		it("should not transition from immutable to building", () => {
			const immutableState: StructaStatusState<{ count: number }> = {
				status: 'immutable',
				data: { count: 5 } as any
			};

			const result = transitionToBuilding(immutableState);

			// Should return the same state unchanged
			assert.strictEqual(result, immutableState);
			assert(isImmutableStatus(result));
		});
	});

	describe("Building Mode Operations", () => {
		it("should stage changes in building mode", () => {
			const buildingState: StructaStatusState<{ count: number; name: string }> = {
				status: 'building',
				data: { count: 5, name: 'original' },
				changes: {}
			};

			const updatedState = stageChange(buildingState, 'count', 10);
			const updatedState2 = stageChange(updatedState, 'name', 'updated');

			assert(isBuildingStatus(updatedState2));
			assert.strictEqual(updatedState2.data.count, 5); // Original unchanged
			assert.strictEqual(updatedState2.data.name, 'original'); // Original unchanged
			assert.strictEqual(updatedState2.changes.count, 10); // Change staged
			assert.strictEqual(updatedState2.changes.name, 'updated'); // Change staged
		});

		it("should not stage changes on non-building states", () => {
			const mutableState: StructaStatusState<{ count: number }> = {
				status: 'mutable',
				data: { count: 5 }
			};

			const result = stageChange(mutableState, 'count', 10);

			// Should return the same state unchanged
			assert.strictEqual(result, mutableState);
			assert(isMutableStatus(result));
		});

		it("should finalize building changes", () => {
			const buildingState: StructaStatusState<{ count: number; name: string }> = {
				status: 'building',
				data: { count: 5, name: 'original' },
				changes: { count: 10, name: 'updated' }
			};

			const finalizedState = finalizeBuilding(buildingState);

			assert(isMutableStatus(finalizedState));
			// Check that the effective data contains the changes
			const effectiveData = getEffectiveData(buildingState);
			assert.strictEqual(effectiveData.count, 10);
			assert.strictEqual(effectiveData.name, 'updated');
		});

		it("should not finalize non-building states", () => {
			const mutableState: StructaStatusState<{ count: number }> = {
				status: 'mutable',
				data: { count: 5 }
			};

			const result = finalizeBuilding(mutableState);

			// Should return the same state unchanged
			assert.strictEqual(result, mutableState);
			assert(isMutableStatus(result));
		});

		it("should cancel building changes", () => {
			const buildingState: StructaStatusState<{ count: number; name: string }> = {
				status: 'building',
				data: { count: 5, name: 'original' },
				changes: { count: 10, name: 'updated' }
			};

			const cancelledState = cancelBuilding(buildingState);

			assert(isMutableStatus(cancelledState));
			assert.strictEqual(cancelledState.data.count, 5); // Original preserved
			assert.strictEqual(cancelledState.data.name, 'original'); // Original preserved
		});

		it("should not cancel non-building states", () => {
			const mutableState: StructaStatusState<{ count: number }> = {
				status: 'mutable',
				data: { count: 5 }
			};

			const result = cancelBuilding(mutableState);

			// Should return the same state unchanged
			assert.strictEqual(result, mutableState);
			assert(isMutableStatus(result));
		});
	});

	describe("Utility Functions", () => {
		it("should get effective data including changes", () => {
			const buildingState: StructaStatusState<{ count: number; name: string }> = {
				status: 'building',
				data: { count: 5, name: 'original' },
				changes: { count: 10 }
			};

			const effectiveData = getEffectiveData(buildingState);

			assert.strictEqual(effectiveData.count, 10); // Change applied
			assert.strictEqual(effectiveData.name, 'original'); // No change
		});

		it("should check mutation permissions", () => {
			const mutableState: StructaStatusState<{ count: number }> = {
				status: 'mutable',
				data: { count: 5 }
			};
			const immutableState: StructaStatusState<{ count: number }> = {
				status: 'immutable',
				data: { count: 5 } as any
			};
			const buildingState: StructaStatusState<{ count: number }> = {
				status: 'building',
				data: { count: 5 },
				changes: {}
			};

			assert(canMutate(mutableState));
			assert(canMutate(buildingState));
			assert(!canMutate(immutableState));
		});

		it("should check read-only status", () => {
			const mutableState: StructaStatusState<{ count: number }> = {
				status: 'mutable',
				data: { count: 5 }
			};
			const immutableState: StructaStatusState<{ count: number }> = {
				status: 'immutable',
				data: { count: 5 } as any
			};
			const buildingState: StructaStatusState<{ count: number }> = {
				status: 'building',
				data: { count: 5 },
				changes: {}
			};

			assert(!isReadOnly(mutableState));
			assert(!isReadOnly(buildingState));
			assert(isReadOnly(immutableState));
		});
	});

	describe("Structa Class Integration", () => {
		it("should initialize with mutable status", () => {
			const structa = new Structa("test", { count: 0 });

			assert(isMutableStatus(structa.statusState));
			assert.strictEqual(structa.statusState.data.count, 0);
			assert(structa.canMutate());
			assert(!structa.isReadOnly());
		});

		it("should transition to immutable discriminated status", () => {
			const structa = new Structa("test", { count: 5 });

			structa.asImmutableDiscriminated();

			assert(isImmutableStatus(structa.statusState));
			assert(!structa.canMutate());
			assert(structa.isReadOnly());
		});

		it("should transition back to mutable discriminated status", () => {
			const structa = new Structa("test", { count: 5 });
			structa.asImmutableDiscriminated();

			structa.asMutableDiscriminated();

			assert(isMutableStatus(structa.statusState));
			assert(structa.canMutate());
			assert(!structa.isReadOnly());
		});

		it("should handle building mode operations", () => {
			const structa = new Structa("test", { count: 5, name: 'original' });

			structa.asBuilding();
			assert(isBuildingStatus(structa.statusState));

			structa.stageChange('count', 10);
			structa.stageChange('name', 'updated');

			// Original data unchanged
			assert.strictEqual(structa.statusState.data.count, 5);
			assert.strictEqual(structa.statusState.data.name, 'original');

			// Effective data includes changes
			const effective = structa.getEffectiveData();
			assert.strictEqual(effective.count, 10);
			assert.strictEqual(effective.name, 'updated');

			// Finalize changes
			structa.finalizeBuilding();
			assert(isMutableStatus(structa.statusState));
			assert.strictEqual(structa.statusState.data.count, 10);
			assert.strictEqual(structa.statusState.data.name, 'updated');
		});

		it("should cancel building mode", () => {
			const structa = new Structa("test", { count: 5, name: 'original' });

			structa.asBuilding();
			structa.stageChange('count', 10);
			structa.stageChange('name', 'updated');

			structa.cancelBuilding();

			assert(isMutableStatus(structa.statusState));
			// Original data preserved
			assert.strictEqual(structa.statusState.data.count, 5);
			assert.strictEqual(structa.statusState.data.name, 'original');
		});
	});
});